import { useEffect, useRef } from 'react';

interface Props {
  audioRef: React.RefObject<HTMLAudioElement>;
  isPlaying: boolean;
  height?: number;
  barCount?: number;
  compact?: boolean;
}

/**
 * Classic Winamp-inspired segmented LED spectrum analyzer.
 * Connects to the HTML <audio> element via Web Audio API AnalyserNode
 * so bars react to real audio frequencies in real time.
 */
export function WinampVisualizer({
  audioRef,
  isPlaying,
  height = 44,
  barCount = 24,
  compact = false,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef<boolean>(false);
  const peaksRef = useRef<number[]>(new Array(barCount).fill(0));
  const peakHoldRef = useRef<number[]>(new Array(barCount).fill(0));
  const smoothRef = useRef<number[]>(new Array(barCount).fill(0));

  useEffect(() => {
    const audioEl = audioRef.current as (HTMLAudioElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }) | null;
    if (!audioEl || !isPlaying) return;

    try {
      // Never hijack <audio> output with createMediaElementSource() — if AudioContext
      // is suspended or attached twice, it silences playback completely.
      // Instead, tap a read-only copy via captureStream() when available.
      const capture = audioEl.captureStream?.() ?? audioEl.mozCaptureStream?.();
      if (!capture || capture.getAudioTracks().length === 0) return;

      if (!ctxRef.current) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctxRef.current = new AudioCtx();
      }
      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume().catch(() => {});
      }
      if (!sourceConnectedRef.current && ctxRef.current) {
        const analyser = ctxRef.current.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        const source = ctxRef.current.createMediaStreamSource(capture);
        source.connect(analyser);
        // Do NOT connect analyser to destination (audio element already plays to speakers)
        analyserRef.current = analyser;
        sourceConnectedRef.current = true;
      }
    } catch {
      // Gracefully fall back to smooth animated equalizer bars while audio plays directly to speakers
    }
  }, [audioRef, isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (peaksRef.current.length !== barCount) {
      peaksRef.current = new Array(barCount).fill(0);
      peakHoldRef.current = new Array(barCount).fill(0);
      smoothRef.current = new Array(barCount).fill(0);
    }

    let raf = 0;
    const freqData = new Uint8Array(128);
    let phase = 0;

    const render = () => {
      phase += 0.08;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Dark Winamp LCD backdrop
      ctx.fillStyle = '#0c101b';
      ctx.fillRect(0, 0, w, h);

      // Subtle horizontal grid lines
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      const segH = compact ? 3 : 4;
      const segGap = 1;
      const stepY = segH + segGap;
      const maxSegs = Math.floor((h - 4) / stepY);

      const analyser = analyserRef.current;
      let hasLiveEnergy = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < 40; i++) {
          if (freqData[i] > 2) {
            hasLiveEnergy = true;
            break;
          }
        }
      }

      const gap = compact ? 2 : 3;
      const barW = Math.max(3, Math.floor((w - gap * (barCount + 1)) / barCount));

      for (let i = 0; i < barCount; i++) {
        let level = 0;
        if (isPlaying) {
          if (hasLiveEnergy) {
            // Focus on musical frequencies (low/mid biased across spectrum)
            const idx = Math.floor(Math.pow(i / barCount, 1.35) * 72);
            const raw = (freqData[idx] ?? 0) / 255;
            level = Math.min(1, raw * 1.18);
          } else {
            // Fallback smooth wave animation while stream buffers or audio context initializes
            const wave =
              0.42 +
              0.28 * Math.sin(phase * 1.4 + i * 0.55) +
              0.2 * Math.sin(phase * 2.3 - i * 0.35);
            level = Math.max(0.08, Math.min(0.92, wave));
          }
        }

        // Smooth decay
        if (level > smoothRef.current[i]) {
          smoothRef.current[i] = level;
        } else {
          smoothRef.current[i] = Math.max(0, smoothRef.current[i] - 0.045);
        }

        const activeSegs = Math.round(smoothRef.current[i] * maxSegs);

        // Peak cap hold & fall
        if (activeSegs >= peaksRef.current[i]) {
          peaksRef.current[i] = activeSegs;
          peakHoldRef.current[i] = 14;
        } else if (peakHoldRef.current[i] > 0) {
          peakHoldRef.current[i]--;
        } else if (peaksRef.current[i] > 0) {
          peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 0.35);
        }

        const x = gap + i * (barW + gap);

        for (let s = 0; s < activeSegs; s++) {
          const y = h - 2 - (s + 1) * stepY;
          const ratio = s / Math.max(1, maxSegs - 1);
          // Classic Winamp green -> yellow -> orange -> red
          if (ratio > 0.8) ctx.fillStyle = '#ef4444';
          else if (ratio > 0.62) ctx.fillStyle = '#f59e0b';
          else if (ratio > 0.45) ctx.fillStyle = '#facc15';
          else ctx.fillStyle = '#22c55e';
          ctx.fillRect(x, y, barW, segH);
        }

        // Draw crisp peak cap
        const peakSeg = Math.round(peaksRef.current[i]);
        if (peakSeg > 0 && isPlaying) {
          const py = h - 2 - peakSeg * stepY;
          ctx.fillStyle = '#e2fbe8';
          ctx.fillRect(x, Math.max(1, py), barW, 2);
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, barCount, compact]);

  return (
    <canvas
      ref={canvasRef}
      width={compact ? 196 : 420}
      height={height}
      className={compact ? 'winamp-canvas compact' : 'winamp-canvas'}
      aria-label="Audio spectrum visualizer"
    />
  );
}

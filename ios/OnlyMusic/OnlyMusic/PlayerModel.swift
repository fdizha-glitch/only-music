import SwiftUI
import AVFoundation
import MediaPlayer

@MainActor final class PlayerModel: ObservableObject {
    @Published private(set) var current: Track?
    @Published private(set) var queue: [Track] = []
    @Published private(set) var playing = false
    @Published private(set) var loading = false
    @Published private(set) var position: Double = 0
    @Published private(set) var duration: Double = 0
    @Published var error: String?
    let player = AVPlayer()
    private var offset: Double = 0
    private var origin: URL?
    private var isLocal = false
    private var token = UUID()
    private var ticker: Any?
    private var itemObserver: NSKeyValueObservation?
    private var controlObserver: NSKeyValueObservation?
    private var endObserver: NSObjectProtocol?
    private var interruptionObserver: NSObjectProtocol?
    private var routeObserver: NSObjectProtocol?
    private var resolver: ((Track) async throws -> (URL, Bool))?

    init() {
        ticker = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] time in
            Task { @MainActor in
                guard let self else { return }
                let seconds = time.seconds
                if seconds.isFinite { self.position = max(0, seconds + self.offset) }
                let total = self.player.currentItem?.duration.seconds ?? 0
                if total.isFinite && total > 0 { self.duration = max(total + self.offset, self.current?.seconds ?? 0) }
                self.updateNowPlaying()
            }
        }
        controlObserver = player.observe(\.timeControlStatus, options: [.new, .initial]) { [weak self] _, _ in
            Task { @MainActor in
                guard let self else { return }
                self.playing = self.player.timeControlStatus == .playing
                if self.playing { self.loading = false }
                self.updateNowPlaying()
            }
        }
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) { [weak self] note in
            Task { @MainActor in
                guard let self, note.object as? AVPlayerItem === self.player.currentItem else { return }
                self.playing = false
                self.next()
            }
        }
        interruptionObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            Task { @MainActor in
                guard let self, let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                      AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
                self.pause()
            }
        }
        routeObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
            Task { @MainActor in
                guard let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
                      AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
                self?.pause()
            }
        }
        setupRemoteCommands()
    }
    func configure(resolver: @escaping (Track) async throws -> (URL, Bool)) { self.resolver = resolver }
    func play(_ track: Track, following: [Track] = []) {
        queue = following.filter { $0.url != track.url }
        start(track)
    }
    func enqueue(_ track: Track) { if current?.url != track.url && !queue.contains(where: { $0.url == track.url }) { queue.append(track) } }
    private func start(_ track: Track) {
        guard let resolver else { return }
        let request = UUID(); token = request
        player.pause(); player.replaceCurrentItem(with: nil)
        current = track; position = 0; offset = 0; duration = track.seconds
        loading = true; error = nil
        Task {
            do {
                let (url, local) = try await resolver(track)
                guard token == request else { return }
                origin = url; isLocal = local
                try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
                try AVAudioSession.sharedInstance().setActive(true)
                replace(url)
                player.play()
            } catch {
                guard token == request else { return }
                loading = false; self.error = error.localizedDescription
            }
        }
    }
    private func replace(_ url: URL) {
        let item = AVPlayerItem(url: url)
        player.replaceCurrentItem(with: item)
        itemObserver = item.observe(\.status, options: [.new, .initial]) { [weak self] item, _ in
            Task { @MainActor in
                guard let self, self.player.currentItem === item else { return }
                if item.status == .failed {
                    self.loading = false
                    self.error = item.error?.localizedDescription ?? "Audio stream unavailable."
                } else if item.status == .readyToPlay {
                    self.loading = false
                }
            }
        }
    }
    func pause() { player.pause(); playing = false; updateNowPlaying() }
    func resume() {
        guard current != nil else { return }
        if player.currentItem == nil || player.currentItem?.status == .failed {
            if let current { start(current) }; return
        }
        do { try AVAudioSession.sharedInstance().setActive(true); player.play() }
        catch { self.error = error.localizedDescription }
    }
    func toggle() { if playing { pause() } else { resume() } }
    func next() {
        if !queue.isEmpty { start(queue.removeFirst()) } else { pause() }
    }
    func seek(_ seconds: Double) {
        guard let origin, seconds.isFinite else { return }
        let target = max(0, duration > 0 ? min(seconds, duration) : seconds)
        if isLocal {
            player.seek(to: CMTime(seconds: target, preferredTimescale: 600)); position = target; return
        }
        guard var components = URLComponents(url: origin, resolvingAgainstBaseURL: true) else { return }
        var items = components.queryItems ?? []; items.removeAll { $0.name == "start" }
        if target > 0 { items.append(URLQueryItem(name: "start", value: String(Int(target)))) }
        components.queryItems = items
        guard let url = components.url else { return }
        let wasPlaying = playing
        offset = target; position = target; error = nil
        replace(url)
        if wasPlaying { player.play() }
    }
    private func setupRemoteCommands() {
        let commands = MPRemoteCommandCenter.shared()
        commands.playCommand.addTarget { [weak self] _ in Task { @MainActor in self?.resume() }; return .success }
        commands.pauseCommand.addTarget { [weak self] _ in Task { @MainActor in self?.pause() }; return .success }
        commands.togglePlayPauseCommand.addTarget { [weak self] _ in Task { @MainActor in self?.toggle() }; return .success }
        commands.nextTrackCommand.addTarget { [weak self] _ in Task { @MainActor in self?.next() }; return .success }
        commands.skipForwardCommand.preferredIntervals = [15]
        commands.skipBackwardCommand.preferredIntervals = [15]
        commands.skipForwardCommand.addTarget { [weak self] _ in Task { @MainActor in if let self { self.seek(self.position + 15) } }; return .success }
        commands.skipBackwardCommand.addTarget { [weak self] _ in Task { @MainActor in if let self { self.seek(self.position - 15) } }; return .success }
        commands.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let event = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            Task { @MainActor in self?.seek(event.positionTime) }; return .success
        }
    }
    private func updateNowPlaying() {
        guard let current else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: current.title,
            MPMediaItemPropertyArtist: current.channel,
            MPMediaItemPropertyPlaybackDuration: duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
            MPNowPlayingInfoPropertyPlaybackRate: playing ? 1.0 : 0.0
        ]
    }
}

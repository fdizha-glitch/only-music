import { validateQuery, validateUrl, validateMaxResults, validateFormat } from './validation';

// ─── validateQuery ────────────────────────────────────────────────────────────

describe('validateQuery', () => {
  it('accepts a valid query', () => {
    const result = validateQuery('never gonna give you up');
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.value).toBe('never gonna give you up');
  });

  it('trims whitespace', () => {
    const result = validateQuery('  cats  ');
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.value).toBe('cats');
  });

  it('rejects empty string', () => {
    expect(validateQuery('')).toMatchObject({ valid: false });
    expect(validateQuery('   ')).toMatchObject({ valid: false });
  });

  it('rejects non-string', () => {
    expect(validateQuery(42)).toMatchObject({ valid: false });
    expect(validateQuery(null)).toMatchObject({ valid: false });
    expect(validateQuery(undefined)).toMatchObject({ valid: false });
  });

  it('rejects query exceeding max length', () => {
    const longQuery = 'a'.repeat(201);
    expect(validateQuery(longQuery)).toMatchObject({ valid: false });
  });

  it('accepts queries with common punctuation', () => {
    expect(validateQuery("what's up? (2024) - documentary")).toMatchObject({ valid: true });
    expect(validateQuery('C++ tutorial #1')).toMatchObject({ valid: true });
  });

  it('rejects queries with shell-injection characters', () => {
    expect(validateQuery('test; rm -rf /')).toMatchObject({ valid: false });
    expect(validateQuery('$(evil command)')).toMatchObject({ valid: false });
    expect(validateQuery('`dangerous`')).toMatchObject({ valid: false });
  });
});

// ─── validateUrl ─────────────────────────────────────────────────────────────

describe('validateUrl', () => {
  const validUrls = [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://vimeo.com/123456789',
  ];

  test.each(validUrls)('accepts valid URL: %s', url => {
    expect(validateUrl(url)).toMatchObject({ valid: true });
  });

  const invalidUrls = [
    'https://evil.com/malware.exe',
    'https://notallowed.com/watch?v=xyz',
    'javascript:alert(1)',
    'file:///etc/passwd',
    '',
    '   ',
    'not a url at all',
  ];

  test.each(invalidUrls)('rejects invalid/disallowed URL: %s', url => {
    expect(validateUrl(url)).toMatchObject({ valid: false });
  });

  it('rejects non-string', () => {
    expect(validateUrl(null)).toMatchObject({ valid: false });
    expect(validateUrl(123)).toMatchObject({ valid: false });
  });
});

// ─── validateMaxResults ───────────────────────────────────────────────────────

describe('validateMaxResults', () => {
  it('returns clamped valid values', () => {
    expect(validateMaxResults(10)).toBe(10);
    expect(validateMaxResults(1)).toBe(1);
    expect(validateMaxResults(50)).toBe(50);
  });

  it('clamps to minimum of 1', () => {
    expect(validateMaxResults(0)).toBe(20); // invalid => default
    expect(validateMaxResults(-5)).toBe(20);
  });

  it('clamps to maximum of 50', () => {
    expect(validateMaxResults(100)).toBe(50);
  });

  it('handles strings', () => {
    expect(validateMaxResults('15')).toBe(15);
  });

  it('returns default for non-numeric', () => {
    expect(validateMaxResults('abc')).toBe(20);
    expect(validateMaxResults(null)).toBe(20);
  });
});

// ─── validateFormat ───────────────────────────────────────────────────────────

describe('validateFormat', () => {
  it('maps known format names to audio-only yt-dlp format strings', () => {
    expect(validateFormat('best')).toContain('bestaudio');
    expect(validateFormat('best')).not.toContain('bestvideo');
    expect(validateFormat('m4a')).toContain('m4a');
    expect(validateFormat('mp3')).toContain('mp3');
    expect(validateFormat('audio')).toContain('bestaudio');
    expect(validateFormat('flac')).toContain('flac');
  });

  it('defaults to audio-only for unknown formats', () => {
    expect(validateFormat('unknown-format')).toContain('bestaudio');
    expect(validateFormat('mp4')).toContain('bestaudio');
    expect(validateFormat(null)).toContain('bestaudio');
  });

  it('never allows arbitrary shell strings', () => {
    const result = validateFormat('$(rm -rf /)');
    expect(result).not.toContain('$');
    expect(result).not.toContain('rm');
  });
});

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const validation_1 = require("./validation");
// ─── validateQuery ────────────────────────────────────────────────────────────
describe('validateQuery', () => {
    it('accepts a valid query', () => {
        const result = (0, validation_1.validateQuery)('never gonna give you up');
        expect(result.valid).toBe(true);
        if (result.valid)
            expect(result.value).toBe('never gonna give you up');
    });
    it('trims whitespace', () => {
        const result = (0, validation_1.validateQuery)('  cats  ');
        expect(result.valid).toBe(true);
        if (result.valid)
            expect(result.value).toBe('cats');
    });
    it('rejects empty string', () => {
        expect((0, validation_1.validateQuery)('')).toMatchObject({ valid: false });
        expect((0, validation_1.validateQuery)('   ')).toMatchObject({ valid: false });
    });
    it('rejects non-string', () => {
        expect((0, validation_1.validateQuery)(42)).toMatchObject({ valid: false });
        expect((0, validation_1.validateQuery)(null)).toMatchObject({ valid: false });
        expect((0, validation_1.validateQuery)(undefined)).toMatchObject({ valid: false });
    });
    it('rejects query exceeding max length', () => {
        const longQuery = 'a'.repeat(201);
        expect((0, validation_1.validateQuery)(longQuery)).toMatchObject({ valid: false });
    });
    it('accepts queries with common punctuation', () => {
        expect((0, validation_1.validateQuery)("what's up? (2024) - documentary")).toMatchObject({ valid: true });
        expect((0, validation_1.validateQuery)('C++ tutorial #1')).toMatchObject({ valid: true });
    });
    it('rejects queries with shell-injection characters', () => {
        expect((0, validation_1.validateQuery)('test; rm -rf /')).toMatchObject({ valid: false });
        expect((0, validation_1.validateQuery)('$(evil command)')).toMatchObject({ valid: false });
        expect((0, validation_1.validateQuery)('`dangerous`')).toMatchObject({ valid: false });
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
        expect((0, validation_1.validateUrl)(url)).toMatchObject({ valid: true });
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
        expect((0, validation_1.validateUrl)(url)).toMatchObject({ valid: false });
    });
    it('rejects non-string', () => {
        expect((0, validation_1.validateUrl)(null)).toMatchObject({ valid: false });
        expect((0, validation_1.validateUrl)(123)).toMatchObject({ valid: false });
    });
});
// ─── validateMaxResults ───────────────────────────────────────────────────────
describe('validateMaxResults', () => {
    it('returns clamped valid values', () => {
        expect((0, validation_1.validateMaxResults)(10)).toBe(10);
        expect((0, validation_1.validateMaxResults)(1)).toBe(1);
        expect((0, validation_1.validateMaxResults)(50)).toBe(50);
    });
    it('clamps to minimum of 1', () => {
        expect((0, validation_1.validateMaxResults)(0)).toBe(20); // invalid => default
        expect((0, validation_1.validateMaxResults)(-5)).toBe(20);
    });
    it('clamps to maximum of 50', () => {
        expect((0, validation_1.validateMaxResults)(100)).toBe(50);
    });
    it('handles strings', () => {
        expect((0, validation_1.validateMaxResults)('15')).toBe(15);
    });
    it('returns default for non-numeric', () => {
        expect((0, validation_1.validateMaxResults)('abc')).toBe(20);
        expect((0, validation_1.validateMaxResults)(null)).toBe(20);
    });
});
// ─── validateFormat ───────────────────────────────────────────────────────────
describe('validateFormat', () => {
    it('maps known format names to audio-only yt-dlp format strings', () => {
        expect((0, validation_1.validateFormat)('best')).toContain('bestaudio');
        expect((0, validation_1.validateFormat)('best')).not.toContain('bestvideo');
        expect((0, validation_1.validateFormat)('m4a')).toContain('m4a');
        expect((0, validation_1.validateFormat)('mp3')).toContain('mp3');
        expect((0, validation_1.validateFormat)('audio')).toContain('bestaudio');
        expect((0, validation_1.validateFormat)('flac')).toContain('flac');
    });
    it('defaults to audio-only for unknown formats', () => {
        expect((0, validation_1.validateFormat)('unknown-format')).toContain('bestaudio');
        expect((0, validation_1.validateFormat)('mp4')).toContain('bestaudio');
        expect((0, validation_1.validateFormat)(null)).toContain('bestaudio');
    });
    it('never allows arbitrary shell strings', () => {
        const result = (0, validation_1.validateFormat)('$(rm -rf /)');
        expect(result).not.toContain('$');
        expect(result).not.toContain('rm');
    });
});

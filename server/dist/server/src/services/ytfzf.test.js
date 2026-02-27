"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ytfzf_1 = require("./ytfzf");
// ─── parseYtDlpJsonLines ───────────────────────────────────────────────────────
describe('parseYtDlpJsonLines', () => {
    it('parses valid newline-delimited JSON', () => {
        const raw = [
            JSON.stringify({
                id: 'dQw4w9WgXcQ',
                title: 'Rick Astley - Never Gonna Give You Up',
                url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                channel: 'RickAstleyVEVO',
                duration: 213,
                view_count: 1500000000,
                thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hq720.jpg',
            }),
            JSON.stringify({
                id: 'xyz12345678',
                title: 'Another video',
                webpage_url: 'https://www.youtube.com/watch?v=xyz12345678',
                uploader: 'SomeChannel',
                duration: 60,
            }),
        ].join('\n');
        const results = (0, ytfzf_1.parseYtDlpJsonLines)(raw);
        expect(results).toHaveLength(2);
        expect(results[0].id).toBe('dQw4w9WgXcQ');
        expect(results[0].title).toBe('Rick Astley - Never Gonna Give You Up');
        expect(results[0].url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
        expect(results[0].channel).toBe('RickAstleyVEVO');
        expect(results[0].duration).toBe('3:33');
        expect(results[0].views).toMatch(/1\.5B|1500/);
        expect(results[1].channel).toBe('SomeChannel');
    });
    it('skips lines with missing URLs', () => {
        const raw = JSON.stringify({ title: 'No URL here', duration: 60 });
        expect((0, ytfzf_1.parseYtDlpJsonLines)(raw)).toHaveLength(0);
    });
    it('skips malformed JSON lines gracefully', () => {
        const raw = 'not json\n{"title":"ok","url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","id":"dQw4w9WgXcQ"}';
        const results = (0, ytfzf_1.parseYtDlpJsonLines)(raw);
        expect(results).toHaveLength(1);
        expect(results[0].id).toBe('dQw4w9WgXcQ');
    });
    it('handles empty input', () => {
        expect((0, ytfzf_1.parseYtDlpJsonLines)('')).toHaveLength(0);
        expect((0, ytfzf_1.parseYtDlpJsonLines)('  \n\n  ')).toHaveLength(0);
    });
    it('formats duration correctly', () => {
        const mk = (duration) => JSON.stringify({ id: 'aaa1234567a', title: 't', url: 'https://www.youtube.com/watch?v=aaa1234567a', duration });
        const [r1] = (0, ytfzf_1.parseYtDlpJsonLines)(mk(65));
        expect(r1.duration).toBe('1:05');
        const [r2] = (0, ytfzf_1.parseYtDlpJsonLines)(mk(3661));
        expect(r2.duration).toBe('1:01:01');
        const [r3] = (0, ytfzf_1.parseYtDlpJsonLines)(mk(0));
        expect(r3.duration).toBe('');
    });
});
// ─── parseYtfzfJson ───────────────────────────────────────────────────────────
describe('parseYtfzfJson', () => {
    it('parses a JSON array', () => {
        const arr = [
            { id: 'aaa1234567a', title: 'Video A', url: 'https://www.youtube.com/watch?v=aaa1234567a', channel: 'Chan', duration: '3:00' },
            { id: 'bbb1234567b', title: 'Video B', url: 'https://www.youtube.com/watch?v=bbb1234567b', uploader: 'User', duration: '5:00' },
        ];
        const results = (0, ytfzf_1.parseYtfzfJson)(JSON.stringify(arr));
        expect(results).toHaveLength(2);
        expect(results[0].title).toBe('Video A');
        expect(results[1].channel).toBe('User');
    });
    it('handles a single JSON object (not array)', () => {
        const obj = { id: 'ccc1234567c', title: 'Solo', url: 'https://www.youtube.com/watch?v=ccc1234567c', channel: 'C' };
        const results = (0, ytfzf_1.parseYtfzfJson)(JSON.stringify(obj));
        expect(results).toHaveLength(1);
    });
    it('returns empty array on invalid JSON', () => {
        expect((0, ytfzf_1.parseYtfzfJson)('not json')).toHaveLength(0);
        expect((0, ytfzf_1.parseYtfzfJson)('')).toHaveLength(0);
    });
});
// ─── parseYtfzfText ───────────────────────────────────────────────────────────
describe('parseYtfzfText', () => {
    it('parses url\\ttitle format', () => {
        const raw = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ\tNever Gonna Give You Up';
        const results = (0, ytfzf_1.parseYtfzfText)(raw);
        expect(results).toHaveLength(1);
        expect(results[0].url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
        expect(results[0].title).toBe('Never Gonna Give You Up');
    });
    it('parses title\\turl\\tchannel\\tduration format', () => {
        const raw = 'Never Gonna Give You Up\thttps://www.youtube.com/watch?v=dQw4w9WgXcQ\tRickAstleyVEVO\t3:33';
        const results = (0, ytfzf_1.parseYtfzfText)(raw);
        expect(results).toHaveLength(1);
        expect(results[0].title).toBe('Never Gonna Give You Up');
        expect(results[0].channel).toBe('RickAstleyVEVO');
        expect(results[0].duration).toBe('3:33');
    });
    it('skips comment lines and empty lines', () => {
        const raw = '# comment\n\nhttp://www.youtube.com/watch?v=dQw4w9WgXcQ\tTitle';
        const results = (0, ytfzf_1.parseYtfzfText)(raw);
        expect(results).toHaveLength(1);
    });
    it('skips lines without a valid URL', () => {
        const raw = 'Just a plain line without URL';
        expect((0, ytfzf_1.parseYtfzfText)(raw)).toHaveLength(0);
    });
    it('handles multiple results', () => {
        const lines = [
            'https://www.youtube.com/watch?v=vid1111111a\tTitle 1',
            'https://www.youtube.com/watch?v=vid2222222b\tTitle 2',
            'https://www.youtube.com/watch?v=vid3333333c\tTitle 3',
        ];
        const results = (0, ytfzf_1.parseYtfzfText)(lines.join('\n'));
        expect(results).toHaveLength(3);
    });
});

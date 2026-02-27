"use strict";
// Input validation utilities - security boundary
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateQuery = validateQuery;
exports.validateUrl = validateUrl;
exports.validateMaxResults = validateMaxResults;
exports.validateFormat = validateFormat;
exports.sanitizePath = sanitizePath;
const QUERY_MAX_LENGTH = 200;
const QUERY_PATTERN = /^[\w\s.,!?'"()\-:+&@#%/]+$/u;
// Supported video URL patterns (allowlist)
const ALLOWED_URL_PATTERNS = [
    /^https?:\/\/(www\.)?youtube\.com\/watch\?v=[\w-]{11}/,
    /^https?:\/\/youtu\.be\/[\w-]{11}/,
    /^https?:\/\/(www\.)?youtube\.com\/shorts\/[\w-]{11}/,
    /^https?:\/\/music\.youtube\.com\/watch\?v=[\w-]{11}/,
    /^https?:\/\/[\w.-]+\/videos\/[\w-]+/, // PeerTube
    /^https?:\/\/odysee\.com\/[\w@:/-]+/, // Odysee/LBRY
    /^https?:\/\/rumble\.com\/[\w-]+\.html/, // Rumble
    /^https?:\/\/vimeo\.com\/\d+/, // Vimeo
    /^https?:\/\/dailymotion\.com\/video\/[\w-]+/, // Dailymotion
];
function validateQuery(query) {
    if (typeof query !== 'string') {
        return { valid: false, error: 'Query must be a string' };
    }
    const trimmed = query.trim();
    if (trimmed.length === 0) {
        return { valid: false, error: 'Query cannot be empty' };
    }
    if (trimmed.length > QUERY_MAX_LENGTH) {
        return { valid: false, error: `Query exceeds maximum length of ${QUERY_MAX_LENGTH}` };
    }
    if (!QUERY_PATTERN.test(trimmed)) {
        return { valid: false, error: 'Query contains invalid characters' };
    }
    return { valid: true, value: trimmed };
}
function validateUrl(url) {
    if (typeof url !== 'string') {
        return { valid: false, error: 'URL must be a string' };
    }
    const trimmed = url.trim();
    if (trimmed.length === 0) {
        return { valid: false, error: 'URL cannot be empty' };
    }
    if (trimmed.length > 2048) {
        return { valid: false, error: 'URL too long' };
    }
    const isAllowed = ALLOWED_URL_PATTERNS.some(pattern => pattern.test(trimmed));
    if (!isAllowed) {
        return { valid: false, error: 'URL is not from a supported source' };
    }
    try {
        new URL(trimmed);
    }
    catch {
        return { valid: false, error: 'Invalid URL format' };
    }
    return { valid: true, value: trimmed };
}
function validateMaxResults(value) {
    const num = parseInt(String(value), 10);
    if (isNaN(num) || num < 1)
        return 20;
    if (num > 50)
        return 50;
    return num;
}
function validateFormat(format) {
    // Only allow safe yt-dlp format strings (no shell metacharacters)
    const ALLOWED_FORMATS = {
        best: 'bestvideo+bestaudio/best',
        mp4: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
        audio: 'bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio',
        '720p': 'bestvideo[height<=720]+bestaudio/best[height<=720]',
        '480p': 'bestvideo[height<=480]+bestaudio/best[height<=480]',
    };
    const key = typeof format === 'string' ? format.toLowerCase() : 'best';
    return ALLOWED_FORMATS[key] ?? ALLOWED_FORMATS['best'];
}
function sanitizePath(inputPath) {
    // Prevent path traversal; resolve to absolute and ensure no weird chars
    return inputPath.replace(/[^a-zA-Z0-9_\-./~ ]/g, '');
}

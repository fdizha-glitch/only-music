# Only Music iOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Build a native iPhone client with private connectivity to the existing Mac backend.
**Architecture:** SwiftUI UI, AVPlayer and MediaPlayer for audio, Codable API and file-backed local library. Add a safe job-file endpoint to the existing Express server.
**Tech Stack:** Swift, SwiftUI, AVFoundation, MediaPlayer, URLSession, TypeScript, Express, Jest.
**Spec:** docs/superpowers/specs/2026-12-20-only-music-ios-design.md

## Global Constraints
- iOS 17+, distinct bundle identifier, native SwiftUI. Preserve original branding.
- MacBook backend, localhost during development, authenticated private HTTPS for a physical phone. Never make the existing backend public.
- Preserve desktop/web behavior. Authorised downloads only, no DRM bypass.
- Do not claim installation or physical-device playback without device evidence.

### Task 1 — Project and native API
- [ ] Create ios/OnlyMusic/OnlyMusic.xcodeproj, asset catalog and Info.plist with background audio; use existing app-icon.png.
- [ ] Implement Track, Job, Playlist, SavedAudio Codable models and APIClient: health(), search(query:), play(track:), jobs(), enqueue(track:), downloadFile(job:). Validate HTTPS except local simulator/test connections.
- [ ] Build API and model Swift sources for arm64 iOS Simulator with the installed SDK; verify project settings and app metadata.

### Task 2 — Playback and library
- [ ] Implement PlayerModel using AVPlayer, AVAudioSession .playback, periodic time observer, remote play/pause/seek, queue and errors; keep local audio and stream seek separate.
- [ ] Implement LibraryStore using Codable on disk for recents, favourites, playlists and saved audio. Store downloaded files in an app-sandbox directory, not shared paths.
- [ ] Implement native discovery, search result rows, compact Now Playing, Library, Downloads and Settings screens; confirm playback/download rights explicitly and show backend connection status.

### Task 3 — Authorised job retrieval
- [ ] Write Jest tests for resolveCompletedAudioFile: valid completed file, pending job, wrong extension, outside root and symlink escape.
- [ ] Run Jest tests before implementing the helper; implement path realpath containment, success status, audio extensions and file stat.
- [ ] Add GET /api/jobs/:id/file using the validated job ID; preserve existing APIs. Correct destination extraction in jobQueue without changing normal download flow.
- [ ] Run server tests, TypeScript and client build. Verify no public binding change.

### Task 4 — Verification and deployment
- [ ] Build iOS app using full Xcode; if simulator unavailable, perform a compile-only check using iPhoneSimulator SDK.
- [ ] Verify native screens and actual playback if simulator/device is available; record limitations.
- [ ] Commit only project sources, asset catalog, tests and backend additions to an iOS development branch. Include setup instructions for Xcode signing and private Mac backend connectivity.

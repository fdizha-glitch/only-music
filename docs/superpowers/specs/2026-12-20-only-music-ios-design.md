# Only Music — native iPhone app

Date: 2026-12-20

## Goal
Deliver an original SwiftUI iPhone app with the existing Only Music branding and the core music-discovery and playback experience, using the owner's MacBook as the first private backend host. Keep the existing React site and macOS launcher working. Personal Xcode installation is the initial distribution route; App Store distribution and an always-on cloud host are outside the initial release.

## Architecture
- New Xcode project under `ios/OnlyMusic/`, in this repository. Use a distinct iOS bundle identifier (`com.fungaiinc.onlymusic.ios`); deploy to iOS 17 or later.
- Native SwiftUI tabs: Discover, Search, Library, Downloads, Settings. Persistent compact player opens a full Now Playing screen. Reuse the existing iPhone icon asset and the navy/white Only Music palette; native typography, Dynamic Type, VoiceOver labels and accessible controls.
- Explicit service layer wraps the existing backend: health, search, play, stream, job queue and download history. Codable domain models isolate server responses. A saved backend URL is editable in Settings; show connection/dependency errors and allow retry. Simulator testing may connect to localhost; for the physical iPhone use private authenticated HTTPS connectivity to the Mac, preferably Tailscale Serve, with access restricted to the owner's devices. Do not expose the unauthenticated server publicly, weaken transport protections, or forward an open port.
- Native player uses AVPlayer, AVAudioSession playback category and the audio background mode. Provide play/pause, progress, seek, skip, queue, track artwork and Now Playing metadata plus remote command handlers. Support interruptions and route changes, Bluetooth and AirPlay through the system. If streaming on a particular provider fails, show a recoverable error rather than claiming success.
- Persist favourites, recent tracks, and user-created playlists on-device. No new accounts, remote database or automatic cloud sync.
- For authorised downloads only, retain the rights-confirmation prompt and job progress. Add a safe server endpoint that serves successful download artifacts by validated job ID inside the configured media directory (no user-controlled paths, symlink escape or arbitrary file reads). Download into the iOS app sandbox via URLSession and support local playback without network. Ensure source permissions and platform terms permit the content.
- The existing browser visualiser is not reusable in SwiftUI. The first player keeps the distinctive LED-style presentation without claiming that animated bars are genuine audio measurements. True frequency-reactive streaming visualisation is a follow-up requiring a compatible audio pipeline.
- Preserve existing desktop search, stream, queue and macOS installation behavior. New server APIs must be additive.

## Implementation stages and acceptance
1. Build the native SwiftUI project, models, API settings, search and discovery, native player and local library; support test fixtures so the UI can be tested even when the host is offline.
2. Add authorised download-file retrieval and offline storage, with backend tests for successful retrieval, failed and pending jobs, malformed IDs and path containment. Test native local playback, queue status and restart persistence.
3. Build and run on an available iPhone simulator. Test navigation, search, errors, playback commands, background and Lock Screen integration where supported, and verify the existing web build and backend unit tests.
4. Configure private connectivity to the running Mac backend; verify health from the iPhone, search, stream and permitted download. Xcode device provisioning requires the owner's Apple account and paired iPhone; choose the owner's personal team in Signing & Capabilities. If Xcode or pairing requires setup, explain the exact human action, not a claim of installation.

## Constraints
The backend Mac must be running and connected for online discovery and streaming. Xcode 27.3 is installed; active developer tools currently point at CommandLineTools and simulator service access is unavailable from the current environment. Device testing requires configuring the full Xcode developer directory and simulator or physical device access. Free personal-team installations expire and need refreshing periodically. Only media with the necessary permissions may be streamed or downloaded; no DRM bypass. No cloud hosting purchase, public publication, or security-sensitive access change without permission.

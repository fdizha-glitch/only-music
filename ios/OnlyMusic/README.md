# Only Music for iPhone

Native SwiftUI client for iOS 17 and later. It retains the Only Music icon, genre discovery, native audio player, recent tracks, favourites, playlists, download queue, and offline playback for media that you own or are authorised to save. It uses the existing Node/Express backend.

## Run the Mac backend

From the repository root (including the new iOS-job file API):
```bash
npm run install:all
npm run build
NODE_ENV=production HOST=127.0.0.1 npm start
```
The default port is 3001. Check http://127.0.0.1:3001/api/health on your Mac. Do not expose this unauthenticated service to the public internet.

## Open the app in Xcode

1. Open `ios/OnlyMusic/OnlyMusic.xcodeproj` in Xcode.
2. Select the **OnlyMusic** target and **Signing & Capabilities**, then choose your Apple Personal Team (or developer team). Xcode will create a development profile for the app.
3. Select your paired iPhone (enable Developer Mode if prompted) and click **Run**. Personal-team profiles expire after seven days; refresh through Xcode.
4. For a simulator, select an installed iPhone simulator, run and enter `http://127.0.0.1:3001` in Only Music Settings.

## Private iPhone connectivity

Install Tailscale on the host Mac and iPhone and sign in using the same account. Limit access to your own devices in your private tailnet. On the Mac, use the official Tailscale Serve command:
```bash
tailscale serve --bg http://127.0.0.1:3001
```
Use the private HTTPS URL displayed by Tailscale in **Only Music → Settings → Private music server**, and select **Test connection**. Do not use Tailscale Funnel or public port forwarding. Keep the Mac awake and running while listening to online music.

## Testing and limitations

- Online search and streaming require the backend and an authorised source; saved compatible audio is available without it.
- The download job must be successful before saving to iPhone; MP3, M4A, AAC, FLAC and WAV files are accepted. Other formats are reported as unsupported.
- The iPhone player provides native AVPlayer, background audio configuration, remote commands, media metadata and queue. It has a decorative LED indicator, not an actual audio-frequency analyser.
- The backend download endpoint serves only successful job artifacts inside the configured download folder.
- Physical device pairing, signing, playback, background playback and AirPlay must be verified on the intended iPhone before declaring production readiness.

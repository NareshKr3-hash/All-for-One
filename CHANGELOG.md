# 4.4.0 preview

- Select nearby AFO servers over Wi-Fi from Android phones and TVs. Manual address entry remains available.
- Download the client-only Android TV APK directly from GitHub. Phone and Windows servers no longer serve a local TV installer.

- Music adds a floating mini browser for Freefy and ListenFree. Choose Bar, Player or Full without reloading the site. Drag edges or corners to resize each floating view. This browser remembers your sizes per site and profile.

- Select a song title to search and play in AFO. YouTube first tries a connected video before falling back to audio. A Windows host can match songs across an authorized home playlist for paired clients.

- Music checks title and artist and starts matching audio in one step. Per-profile source choices, bulk video imports and public YouTube metadata search with an optional channel filter support the in-app player. Missing recordings offer local file playback in compatible browsers. Music accepts multiple selected files and matches audio opened through My Sources.
- Cinema and Immersive have distinct navigation and artwork sizes with layout previews. The video player adds a retry option while keeping browser sandbox protections.

- Music gained a dedicated cover grid and list view. The queue stays available during browsing. The full player remains accessible. Local audio tags and available online metadata contribute to matches.
- Movie, TV, anime, manga and music suggestions use category-specific pools, including relevant local titles. Short artist, genre and language suggestions work in Music.
- Windows and paired readers gained adjustable automatic scrolling and page narration. The Android host keeps its existing scanning and translation controls. The separate TV package remains client-only.
- An optional setup check, weekly schedule, approval controls and a seven-day graph cover two signed video catalog entries. Checks do not modify the existing source configuration or activate a disabled provider.
- Source Discovery offers Circuit and Atlas layouts with the same controls and seven-day history. A scan refresh keeps unsaved changes to the schedule.
- Music now separates artist and song metadata from playback options. Paired devices retry stalled chapter and episode lookups.
- Smart Preloading prepares one selected movie on verified unmetered Wi-Fi. Direct MP4s have a short, capped read-ahead. Embedded movies get an early title lookup.
- New offline tests exercise discovery persistence, metadata, mobile and desktop layouts, reader controls, real OCR with simulated speech, and continuous Music playback using silent audio.

# 4.3.9 preview

- Windows Central reopens a running instance and keeps the server available from the tray when its windows close. The packaged player and console use the AFO icon and an isolated WebView2 profile.
- A wider desktop player leaves room for browsing during playback. Phones use a responsive player. Full-screen controls and source selection are easier to reach.
- The desktop browser shows eight MoonFlix options. Three support direct selection and five use the provider menu. Auto switch handles reported errors and detectable stalls. Resume depends on provider support.
- Home on a Windows server separates movies, TV shows, anime, manga and music into five continuously scrolling rows with individual controls and cover artwork. Manga has chapter selection and a wider reader. Albums open to a track list. The Music filter remains accessible on small screens.
- Android phone and TV builds include shared client and filtering updates. Phone hosting remains available. The Windows portal bundles the new phone and TV APKs.

# 4.3.8 preview

The admin dashboard now uses shaded line graphs for live and seven-day delivery by profile or device. The weekly transfer graph compares downloads and player delivery. Tap or hover for values, or focus a graph and use the arrow keys.

# 4.3.7 preview

Windows and Android hosts keep profile and device delivery charts for seven days in the cache. Admins can clear network history separately. Central labels public and private profiles and prompts before switching to a private profile. The local PC console can show the matching public browser certificate when configured.

# 4.3.6 preview

Admin Network adds live 30-second delivery graphs and session totals by profile and device on Windows and Android hosts.

# 4.3.5 preview

- Admin passwords start at eight characters and phone-hosted viewer passwords at six. New optional viewer PINs on Windows use six to eight digits. Previously saved PINs and pairing codes continue to work.
- Network now shows live AFO transfer rates and combined volume. Download speed tests have been removed. The Windows plan setting is optional.

# 4.3.4 preview

- Desktop, paired browsers and Android share title correction, including transposed letters, missing spaces, category hints and release years. You can retry the original wording. Series classification uses matching provider IDs when available.
- Windows admins can measure download speed and compare it with AFO traffic. The usage chart includes catalog traffic. A failed test keeps the last good measurement. Clearing the cache clears the saved result.

# 4.3.3 preview

Windows-hosted viewers can create profiles with optional PINs. Profile switches restore progress. Online media and read-ahead buffers are keyed by profile. Windows admin shows AFO network use and cache usage per viewer. Recommendations use title artwork. Sample media is excluded from Windows releases and hidden from normal Android browsing.

# Changes in 4.3.2 preview

- First setup asks the owner to create and confirm a password and then opens Devices. Existing accounts keep their credentials.
- Windows Home has a Link a device shortcut. The server console explains where to enter the 8 digits and shows the remaining time. Each code works once.
- Browser and app clients explain how to ask for the code, how to retry after owner setup, and when the optional TV remote uses a separate number.
- Android asks for local owner setup before starting Wi-Fi sharing. Viewers on a phone host use a separate profile created on the host phone.

# Changes in 4.3.1 preview

- The PC-hosted player now shows the title and a back button above the video. The bottom controls have a timeline you can drag, buffered progress, elapsed and total time, 10-second skips, play and pause, mute and full screen. Desktop layouts include volume. Playback speed is available from the top right.
- Tap the video to bring the controls back. Paused video and audio keep the controls visible. The manga reader has a page count and previous and next buttons. The Android client handles full screen and returns to the library when you press Back in the player.
- Android Home, the Windows host home page and Server overview show the Wi-Fi IP address and advertised local name with their port. If name discovery is unavailable, use the IP address. A local-only server does not advertise a Wi-Fi link.
- The Windows launcher prefers the private adapter on the default route when it is in the adapter list. The manual selector remains available.

The PC serves the player interface to paired clients. Update the Windows host to see the controls. The Android launcher and full-screen changes require the updated phone APK. Certificate trust and browser warnings are unchanged.

# Changes in 4.3.0 preview

This single release covers the 4.2.1–4.3.0 development work.

- **4.2.1–4.2.3** · Stream phone videos larger than the rolling cache from one open file per response. Bound sequential reads to the requested range. Continue to check access as data leaves the server.
- **4.2.4–4.2.6** · Reuse the Windows video buffer across requests on the same connection and allow more video data in flight over Wi-Fi. Send a file revision with local Windows video responses.
- **4.2.7–4.2.9** · Check file identity before retrying a broken video in the Android Central bridge. Adapt the Android playlist player's forward and backward buffer goals to the rendition bitrate. Show the active UHD resolution in playback statistics.
- **4.3.0** · Refresh phone, TV and Windows packages and the local installer catalog. Add tests for large media, file changes and high-bitrate buffering.

## Wi-Fi verification

Two physical devices exchanged synthetic 24 fps H.264 video over 5 GHz Wi-Fi using HTTPS. Each host had two tests scheduled for five minutes with one 1080p and one 4K stream at about 4 and 12 Mb/s. In the first attempts Windows confirmed 440 of 600 ranges by cutoff and Android confirmed 160 before a client read timeout. On repeat, Windows confirmed 600 of 600 scheduled ranges, with 0 late. Android confirmed 600 of 600, with 1 late. Windows reported 43–72% signal while hosting the repeat, compared with 36% measured after the first attempt. The test counted one range per second and reported Windows transfers in batches. A late range does not necessarily interrupt a buffered player.

When both devices hosted and received simultaneously for ten minutes, three of four sessions completed. The PC-to-phone 4K stream missed the cutoff. In separate 40-second tests with five 1080p sessions and one 4K session, Windows completed 6 of six and Android completed 6 of six. Completion includes late delivery. All six sessions shared one receiver. With continuous PC delivery over one minute, the combined 1080p and 4K test met 120 of 120 one-second deadlines.

The phone decoded both 20-second clips individually. With the phone serving two simultaneous desktop Chrome players, 1080p ran without waiting after startup. The 4K player paused once for 187 ms. The Windows transfer resumed at the missing byte after an induced interruption and the Android client rejected a different revision. These tests used USB power and test control only. They did not cover battery-only operation, external providers or high-bitrate HDR and HEVC video.

# Changes in 4.2.0 preview

This build combines the 4.1.1–4.2.0 development work in one update.

- **4.1.1–4.1.3** · Reuse a bounded Windows file buffer, batch video-provider reads in 256 KiB blocks, and keep the larger blocks distinct from older disk entries. Keep range validation and media edition checks.
- **4.1.4–4.1.5** · Read cached opening blocks once on Android. Avoid parsing the same access policy twice for a phone media request. Close failed seeks.
- **4.1.6–4.1.7** · Reduce read-ahead and defer speculative transfers when demand or heat rises. Keep the configured viewer and profile limits. Recheck queued work before starting it.
- **4.1.8–4.1.9** · Add Economy mode and live workload readings to the owner console. Refresh readings independently of unsaved edits. Keep thermal status separate from battery and CPU readings.
- **4.2.0** · Update the phone, TV and Windows packages and the local installer database. Include new regression coverage for pressure, admission, recovery, cache boundaries and changed media.

## Household streaming check

Both hosts served six independent viewers at the same time. Across the two 4.2.0 runs, 2.18 GB arrived intact and all 207,360 frames decoded. The clients missed 0 of 8,640 one-second delivery deadlines. Both servers rejected a seventh client with the temporary limit set to six. Your saved limits were unchanged.

The tests used 720p synthetic media, PC loopback, phone HTTPS over USB and software clients on the PC. One title looped for 10 minutes per host. Six separate titles followed for two minutes per host. Results vary by bitrate, source, host and network. CPU and thermal policy tests used simulated inputs for thresholds that were not reached during playback.

# Changes in 4.1.0 preview

## Household controls

- Choose 2, 4, 6 or 8 simultaneous streams, or select a custom limit of 1–50. The optional per-profile limit shares the total pool when turned off.
- Keep Automatic, Hybrid and Manual strategies. A warning appears above the local benchmark estimate.
- Windows scales its bounded request pool with the configured limit and keeps local administration separate from network requests.

## Security

- Admin access starts on the host. A separate opt-in enables admin sign-in over Wi-Fi. Turning it off invalidates remote admin sessions.
- Sign out all admins together, keep viewer sessions separate and expire trusted device grants on the host.
- On the phone, optionally exclude players that need an unsandboxed frame. The previous individual player selections are retained.
- The build checks the installer set, sample hashes and Android signer. Git exclusions cover development signing files and private runtime state.

## Verification and limits

The Windows loopback checks covered all three access modes, revocation, owner sign-out, per-profile limits, cache quotas, eight parallel sample range reads and rejection of the ninth while the total was eight. These were 256-byte reads. They establish admission behavior only. Browser tests covered desktop playback, mobile-width controls, TV-browser pairing and installer integrity.

The APKs were built and checked for packaging and signing. The 4.1.0 preview has not been tested on physical Android or TV hardware. The previous real phone and provider tests were for 4.0.1. Long multi-viewer playback, external source compatibility and thermal capacity still need testing on the target hardware.


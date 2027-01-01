# All for One setup in pictures

[Download the v4.3.8 setup walkthrough, 83 seconds](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.8/All-for-One-Setup-v4.3.8.mp4) · [Get v4.3.9](https://github.com/NareshKr3-hash/All-for-One/releases/tag/v4.3.9) · [Troubleshooting](START-HERE.md)

The screenshots and video show the v4.3.8 setup flow. Download links refer to v4.3.9. For the local v4.4.0 build use the matching files supplied with the package and follow [the updated guide](START-HERE.md).

Use one device as the host. It holds your media library and stays on while other screens play. You can also watch on the host itself. The screens below use a test library and an example address. Use the address displayed on your own server.

## 1. Choose a host

### Windows PC

[Download the Windows x64 EXE](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.9/AFO-Explorer.exe). It is a portable, unsigned preview. [Verify the download](SECURITY.md) before running it. Choose your private Wi-Fi address and **Host a server**. To use AFO only on that PC, choose **Standalone**.

Set an admin password of 8–160 characters. There is no default password. Keep it on the host.

<img src="docs/setup/owner.png" width="460" alt="First-time setup with two empty password fields and the Set up server button">

### Android phone

[Download the Android phone APK](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.9/All-for-One-v4.3.9.apk). On the phone, choose **Server → Set up server**. Create your admin password. In **Browse & play → Sign in → Create profile**, create a separate viewer account. Return to **Server → Host on Wi-Fi** and confirm.

<img src="docs/setup/phone.png" width="312" alt="Android Server overview with Set up server and Connect to server actions">

## 2. Add your own files

- **Windows** · In File Explorer, open `%LOCALAPPDATA%\AFO-Explorer\Library`. Put files into **Movies**, **TV**, **Anime**, **Manga** or **Music**, then refresh the library.
- **Android** · Select **Library → Choose a library folder** and grant access to the folder you want to share.

## 3. Open the server from another screen

On a PC host, open **Server console → Devices**. On a phone host, open **Server**. Keep the host running and connect the viewer to the same private Wi-Fi.

![Example Link a device panel with the local IP address, DNS name and Create access code button](docs/setup/link.png)

- **Installed app** · Choose **Connect to server**. Enter the host name or the private IP shown on the host. Compare the full fingerprint in the app with the host’s **IP certificate** or **Connection details**. Cancel if it differs.
- **Browser** · Use the full HTTPS address, including port 8843. For example, `https://allforone.local:8843/`. If the name does not resolve, try the displayed IP address. If the browser reports an untrusted certificate, stop and use the verified app or set up trust on a device you manage.
- **Android TV or Google TV** · [Download the TV APK](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.9/All-for-One-TV-v4.3.9.apk) on a compatible device. Install it using your TV’s supported app installation flow. Choose **Connect to server · Explorer** with the remote. A phone remote is optional. The TV APK is for Android TV and Google TV only.

![Browser gateway with phone, TV and computer choices](docs/setup/gate.png)

Choose the device you are using. **Continue in browser** opens the player without installation. **Download app** offers device-specific installation choices on a packaged server.

![TV browser showing the app and browser choices](docs/setup/options.png)

## 4. Link the viewer

**Windows host** · Choose **Devices → Create access code** on the PC. Enter all eight digits on the viewer within three minutes. Each code works once. Only select **Remember this device** on a trusted device.

**Phone host** · Sign in with the viewer account created on the hosting phone. Phone hosts do not issue eight-digit PC codes.

<img src="docs/setup/pair.png" width="300" alt="Viewer screen waiting for an eight-digit Windows access code">

## 5. Pick a profile and play

On a Windows-hosted session, choose **Profile → Create profile**, enter a name and optionally set a 6–8 digit PIN. Select **Create and switch**. A profile without a PIN is available to other connected viewers.

Open **Library** and select a title. Use the same profile to resume supported playback on another screen. The test video shown here is excluded from the release.

<img src="docs/setup/profile.png" width="238" alt="New viewer profile with an optional PIN"> <img src="docs/setup/library.png" width="281" alt="Library with a local test title ready for playback">

## 6. Check usage and manage access

In **Server console → Overview → Network**, switch between **Profiles** and **Devices**. The last 30 seconds show live delivery. **7 days** shows recent history when disk caching is on. External players may carry traffic outside AFO. The graph below shows two test viewers on the same computer.

![Network panel with separate delivery graphs for two test profiles](docs/setup/network.png)

To remove a trusted device, use **Devices → Revoke**. When finished hosting, use **Overview → Power** on the PC or **Server → Stop server** on Android.

[First setup and troubleshooting](START-HERE.md) · [Security and release checks](SECURITY.md) · [Privacy](PRIVACY.md)

## Smart Preloading

On a Windows host, open Profiles and turn Smart Preloading on or off for this viewer on this device. It starts enabled. AFO checks the Windows Wi-Fi cost profile. Paired Android clients also check their own Wi-Fi, Data Saver and thermal state. Paired browsers without a verified network signal skip speculative requests. AFO skips warm-up during active server streams, elevated load or economy mode.

A short hover, keyboard focus or recommendation selection can look up one movie ID through the existing catalog before Play. Embedded players still control their video buffers. For supported direct sources AFO targets about six seconds, up to 4 MiB within cache limits. Unknown durations get one initial block. Local files use the operating system's file cache. Speculative reads use data and can contact the enabled catalog or direct source. They do not record watch progress. The standalone Android host uses its existing single-match player preparation setting, now limited to unmetered Wi-Fi.

## Music search

Select **Music** and search for a song or artist. **Audio results** contains playable candidates. The Apple Music India catalog provides up to 100 records with title, artist and album details. Filter by genre or select **Show more**. A catalog entry alone does not grant access to the recording.

Select a song title or **Check & play** to start a search. **Auto** normally checks the library and enabled audio sources first. Switch on **YouTube first** above the catalog to try matching videos first and fall back to audio. AFO remembers that preference for this profile on this device. Picking an individual source overrides Auto. **Local library** checks the server library and files opened in this tab. If no match is found, **Open file** lets you play your copy in a browser with a file picker. **Retry** remains available for temporary connection failures. Standalone Android supports Openverse and the paired audio service. If the paired miniplayer fails to start, AFO tries the full player.

On Windows the administrator can disable Apple in the provider settings. Android standalone uses the online audio preference. Local-only searches skip the catalog.

### Music mini browser

Choose **Music → Freefy** or **Music → ListenFree**. Use **Full** for first-time prompts, search and choosing a track. You may need to tap Play on the site. Opening either site requires no AFO YouTube key.

- **Bar** makes room for browsing AFO. On desktop it requests a wide layout for the website's song details, playback buttons and timeline. Phones use the site's compact controls.
- **Player** opens a floating portrait window. Tap the current song inside the site if you want its expanded artwork and controls.
- **Full** fills AFO with the website. Select Bar or Player to return to a floating window.

Changing views keeps the same webpage open. Each site decides which controls appear and how playback responds to resizing. Drag the header to move the window. In **Bar** and **Player**, drag an edge or corner to resize it. AFO remembers each size separately for that site and profile in this browser. Use **Reset window size** or double-click the header to restore the default. With the header focused, use the arrow keys to move, Shift plus arrow keys to resize and Home to reset. Reload returns to the website's homepage. Where available, the outward arrow opens its homepage in a separate window.

Closing the window, switching sites or profiles, or starting AFO playback ends the embedded session. The external site controls its catalog, login, playback and availability. AFO cannot guarantee that any particular track plays in a browser frame.

### Play your own music without a key

- In Music, choose **Open audio files** in a desktop browser and select one or more audio files. The first plays immediately. Use **Queue** for the rest. Files opened through **My Sources** are also available in Music.
- For a lasting family library on Windows, put audio in `%LOCALAPPDATA%\AFO-Explorer\Library\Music` with the server's default storage location and refresh AFO. Set title and artist tags or use a filename such as `Artist - Title.mp3` so the catalog can match it.
- Apple Music catalog rows provide song information. A catalog entry or YouTube search key alone supplies no playable recording.

### Connect a YouTube library

Use videos you own or have permission to play. You can search public YouTube metadata without connecting a personal YouTube channel.

- **Import a list on this device.** In Music, search for an artist, expand **Connect a YouTube library** above the catalog, then paste three tab-separated spreadsheet columns without a header (song title, artist, HTTPS YouTube URL) or select a TSV or JSON file. Select **Import**. JSON accepts an array of objects with title, artist and either url or videoId. The limit is 1 MiB per import and 2,500 entries per profile on this device. **Clear list** removes imports. Individual links take priority.

#### One shared playlist for the household

1. The Windows server owner enables [YouTube Data API v3](https://developers.google.com/youtube/v3/getting-started) in their Google Cloud project. Restrict a key to that API. Keep the key private and out of source control.
2. Open **Edit environment variables for your account** in Windows. Add a user variable named **AFO_YOUTUBE_API_KEY** with your key on the account running AFO.
3. To connect a collection, set **AFO_YOUTUBE_PLAYLIST_ID** to the ID after list= in the playlist address, starting with PL. Use a public or unlisted playlist of videos you own or have permission to play and share with the household. Private playlists require additional sign-in and are unsupported. Anyone with library access may see matching entries, including unlisted video IDs.
4. Stop AFO using the tray menu and relaunch from the updated environment. Leave the Apple song catalog enabled. In **Music**, search for an artist and look for **YouTube · Home playlist**. **YouTube first** defaults on with a connected playlist or channel. Leave the song’s source on **Auto** and select its title. AFO starts a unique match in a visible YouTube player. To force a YouTube-only check, choose **YouTube** and select the title.
5. When a playlist is configured, AFO searches up to 500 entries from that playlist by title and artist. The first lookup can take longer. The index refreshes on demand after ten minutes. Remove the variable and restart to disconnect it.

An authorized channel can also be selected by setting **AFO_YOUTUBE_CHANNEL_ID** to its 24-character ID beginning with UC. When both variables are set, the channel narrows the playlist. Without either filter, a key enables public metadata search. The key stays on the server. The paired clients use the server for lookups. Standalone Android uses imports and saved links.

Choose **YouTube** beside a song, then **Search video** or **Open video**. AFO searches by title and artist if no saved match exists. A public search can match a video already in your imported collection even when its saved title differs. Other public results are informational only. A configured, authorized channel can supply a unique playable match. Ambiguous results require a different source or **Add video link**. The visible YouTube player requests playback for the selected match. Press Play if the browser requires another tap. Embedding must be allowed. Closing or hiding the player stops it. **Edit video link** changes or removes individual links. Audio queues and **Play all** use audio tracks.

### Choose the home layout

Open **Layout** or **Profiles → Layout**. Cinema uses a dock and compact poster rows on desktop. Immersive uses a wide backdrop, top navigation and larger landscape cards.

# First setup · All for One 4.4.0

For a source checkout, start with the [Windows setup in the README](README.md). Once the launcher opens, continue from step 2 under Windows. The installer choices below apply to packaged builds.

[Follow the illustrated guide](SETUP.md) · [Download v4.4.0](https://github.com/NareshKr3-hash/All-for-One/releases/tag/v4.4.0)

## Connecting with v4.4.0

Install the [latest TV client](https://github.com/NareshKr3-hash/All-for-One/releases/latest/download/AFO-TV.apk) from GitHub while connected to the internet. Open **Find servers on Wi-Fi** and choose your phone or PC. On Android phones choose **Connect to server**. Check the certificate before signing in. If discovery is unavailable, use **Enter address manually**. TV clients cannot host a library.

### Music and search

Select a category before typing two or more letters to narrow suggestions. Under Music choose **Covers** or **List**. A heart saves a favorite for this profile on this client. Select an album, choose a track and open **Queue** to change tracks. Keep browsing while music plays. Switching profiles or reloading ends the current queue. Use **Open full player** on supported Central tracks for the original controls.

AFO uses song and artist names, album titles and available genre and language tags. Missing tags limit results. On the Android host, use Library to edit the track metadata. On Windows, edit the file tags and refresh the library.

### Manga

Open a chapter. Select **Auto-scroll** and choose a speed. Touch or scroll the page to take over. **Narrate** reads English text from the current image using local OCR and an installed voice. Pause scrolling before choosing a page to narrate. Install an offline English voice if the device reports that one is missing. A page with decorative lettering, a distant speech balloon or no text may need manual reading. The phone host also retains the existing manual scanning and language tools.

### Source Discovery

The owner can opt out during initial setup. On an upgraded host open **Server console → Source Discovery** and choose **Scan now** or enable **Scan weekly** and save the schedule. New setups default to Sunday at 03:00 in server time. Automatic scans wait for idle playback. Phone hosts also wait for an unmetered connection and normal thermal conditions. A missed check runs when the host is available.

The first catalog includes FSFE Tube and Debian Social. **Auto-add reviewed sources** applies only to reviewed entries that pass. Choose **Add source** for other successful candidates, or **Ignore** to leave them out. **Restore** returns an ignored candidate for review. The graph compares passing checks with total checks over seven days. Each scan samples up to three public MP4 videos per host. It does not crawl the web, install plug-ins or test an entire video.

On Windows and paired clients choose **My Sources → Discovered**. On a phone-hosted library choose **All → Discovered videos**. Turning scheduling off keeps existing additions. On Windows the PeerTube provider switch also gates discovery and playback of these additions.

## Updating from v4.3.9

- **Windows** · Finish any playback, then stop hosting from **Server console → Overview → Power**. Keep the old EXE as a backup and replace it with the verified v4.4.0 EXE. Start AFO under the same Windows account. Keep `%LOCALAPPDATA%\AFO-Explorer` intact to retain your library settings and pairings. The built-in player uses Microsoft Edge WebView2 and has its own browser storage. You may need to select a profile again.
- **Phone and TV** · Install the matching APK over the previous AFO app. Keep the existing installation and data. If Android reports a signing mismatch, stop and verify the file and signer before changing the installation.
- **Browser** · Reopen the host address or refresh the page after upgrading the server. Save your position first if a third-party player has no resume support.

## Choose one host

### Windows

1. Save **AFO-Explorer.exe** to a dedicated folder on a Windows x64 PC. This preview is a portable, unsigned executable. [Verify your download](SECURITY.md) before opening it.
2. Open **AFO-Explorer.exe**. Select the private Wi-Fi adapter and **Host a server**. Use **Standalone** for this PC only. **Preview alongside v3.4** uses isolated settings and loopback ports for testing.
3. The **Server console** opens on the PC. On first launch choose your own admin password (8–160 characters), confirm it and select **Set up server**. There is no default password. Save it privately. The console takes you to **Devices**. Review the suggested limits under **Performance** when ready.
4. Put media into the matching subfolder under `%LOCALAPPDATA%\AFO-Explorer\Library`. Use Movies, TV, Anime, Manga or Music. Refresh the library. Create viewers under **Profiles & roles**. A viewer PIN can contain 6–8 digits.
5. While the server runs, open **http://127.0.0.1:8878/** on the PC for playback, or **http://127.0.0.1:8878/admin** for the console. These addresses work only on the server PC. Other devices use the displayed Wi-Fi address instead.

### Where did the Windows window go?

Closing a packaged player or console window hides it while hosting continues. In the Windows notification area, check **Show hidden icons**, then right-click the AFO icon for **Open All for One**, **Server console** or **Minimize to tray**. Launching the EXE again reopens the running app. If the embedded window cannot start, check Microsoft Edge WebView2 or open [the player](http://127.0.0.1:8878/) on the host.

### Where do I get the 8-digit code?

1. On the PC running AFO, choose **Link a device** on Home, or **Server console → Devices**. If prompted, sign in with the admin password on the PC.
2. On the other device, join the same private Wi-Fi and open the address shown on the PC. Choose your device and **Continue in browser**, or open **Connect to server** in the installed app. Compare the certificate with **Devices → Verify certificates** on the PC.
3. On the PC, select **Create access code**. The owner sees 8 digits and a countdown. **Replace access code** immediately cancels the previous code.
4. Enter all 8 digits on the other device within 3 minutes and select **Connect**. Use **Remember this device** only on a device you trust. Each code works once. For another device, generate another code.

The optional 6-digit TV remote number is entered on a paired phone. A viewer PIN unlocks a profile. Neither is the PC access code. Keep your admin password on the server.

### Android phone

1. Install **All-for-One-v4.4.0.apk**. During an upgrade keep the existing app installed. Approve installation only for a file whose origin you trust.
2. Open **Browse & play** and create a media profile. Under **Library** select only the folders or files you want viewers to access. Selected library media is shared among authorized profiles.
3. On the host phone, open **Server → Set up server** or **Server console**. Create and confirm a separate admin password if prompted. Press Android Back to return to **Server**. Viewers use the profile name and password from **Browse & play → Sign in → Create profile**. Android hosts do not issue PC pairing codes. On small screens use **More** to reach Performance and Security.
4. Choose **Server → Host on Wi-Fi**. Keep the host connected and review Android's battery and notification settings if it stops while idle. Use **Connection details** to verify the HTTPS fingerprint. Legacy HTTP is unencrypted. Leave it off for regular use.

## Player controls

When you connect to a Windows host, tap the video or move the pointer to show the player controls. Drag the timeline to seek or use the arrows to skip 10 seconds. The speed menu is at the top right. Use the top-left arrow to return to the library. On a keyboard, Space toggles playback, M toggles mute and F switches full screen.

### Browse while watching

On a wide screen, use the left panel to search or browse without interrupting the current video. Use **Full screen** to focus on playback. On a phone, rotate the device or use the full-screen control. Embedded players can supply their own playback controls.

For supported online video, **Auto switch** tries another direct server after a reported error or a detectable stall. Use **Next server** if the picture freezes without a status signal. In the desktop browser, **MoonFlix** lists eight choices. Vidora, Nitno and Hexon open directly. For a choice marked **In player**, use **Choose servers** inside the provider window to finish switching. No browser extension is required.

Automatic resume needs both a reported position and a player that accepts a start time. When automatic seeking is unavailable, use the displayed timestamp to seek manually. Keep the same tab open. Provider availability, menus and ads can change.

### Find manga and music

On Home from a Windows server, browse **Recommended Movies**, **Recommended TV Shows**, **Recommended Anime**, **Recommended Manga** and **Recommended Music**. Use the arrows to move through each row, or **Pause** and **Rotate** to control it. Each visible row glides continuously until you pause it. Hovering over a row or moving keyboard focus to it pauses rotation. Reduced motion starts rotation paused.

- **Manga** · Choose a title, then pick a chapter. Use the page controls to move forward or back. Chapter availability depends on the catalog and language.
- **Music** · Choose an album, then select a track. Use the playback timeline to seek. Browsing the recommendations alone does not start the music.

These rows come from the Windows host. Updating only the phone or TV APK leaves an older server’s page unchanged. The Android phone can still host independently using its own interface.

## Connect a phone, computer or TV

After starting Wi-Fi hosting, find the addresses on Android Home or the Windows host home page. Server overview also lists them. Use the full displayed address including the port. The advertised name can differ if another AFO server is online. These links disappear on Android when sharing stops.

- Join the same private network. Open the address displayed on the server, normally `https://allforone.local:8843/`. If discovery fails, use the displayed private IP with port 8843. If two hosts are running, use the exact name each one displays.
- Check the full SHA-256 certificate fingerprint for the address in use against the host's **Devices** or **Connection details**. If you cannot verify it, stop before entering credentials. The Android client resolves the name to a private IP and displays the IP certificate. A browser may warn about the locally issued certificate.
- Choose the device type and then a browser or installer. Windows hosts issue an eight-digit access code from **Devices**. Use it within three minutes. Android hosts use the profile made on the phone. Use the same address and browser when returning. Changing between IP and hostname can require a new sign-in.
- A TV can use the Android TV app directly. The browser receiver and phone remote remain optional. To administer a host remotely, first enable Wi-Fi admin on that host. Open the verified HTTPS address with `/admin` appended.

## Tune playback and storage

Start with the benchmark suggestion. Increase the total in **Performance** one step at a time. Test real titles on the devices your family uses. If buffering starts, reduce simultaneous playback or lower the media bitrate. The benchmark measures local resources, so it cannot predict internet congestion or sustained phone temperatures.

Choose **Manual** or **Hybrid** to customize limits. Selecting a preset switches to Manual. Turn off **Limit each profile** to let viewers draw from a shared pool. Click **Save changes**. **Run again** refreshes the benchmark. **Apply recommendations** replaces current stream and cache targets. Review custom quotas first.

In **Storage & cache**, move the total slider and optionally enter per-profile amounts in MB. Leave a box empty to share the remaining space equally. Borrowing lets a profile temporarily use spare capacity. Reduce custom quotas first if a smaller cache would exceed the total. Quotas apply to supported cached data. Keep space available for the OS and other apps.

## Quick checks and troubleshooting

| Symptom | Try this |
| --- | --- |
| The PC asks me to sign in instead of creating a password | Close stale test windows. Open the current AFO executable under the Windows account used for hosting and choose **Host a server**. Open the console on that PC. Existing setups use the owner’s saved password. Upgrading keeps it. |
| No code button | On Windows choose **Host a server** with a Wi-Fi address. Standalone is local only. Open mode needs no code. Android hosts use viewer profiles. |
| Code rejected | In **Devices**, choose **Create access code** or **Replace access code** on the PC. Enter only the latest 8 digits on the viewer device, including any leading zero. |
| Can't reach the server | Confirm hosting is on, use the displayed IP address and check whether guest Wi-Fi isolates devices. Keep firewall access scoped to the private network. |
| Admin sign-in is unavailable on Wi-Fi | Open the console on the host. Under Security, enable Wi-Fi administration only if needed. |
| PC unavailable on the phone | Expand Central to refresh or review pairing. Local files and bundled recommendations remain available. A recommended internet stream still needs network access. |
| Player stalls | Check Auto switch, choose a different source or use a local file. Some players need a tap. A substitute stream may have a different cut or playback position. |
| Stream limit reached | Stop an active stream and wait about 25 seconds. Check both the total and per-profile settings. |
| Need a basic player test | On Android use **Settings → Diagnostics → Run muted playback test**. On Windows, add your own media to Library. |

## If a high-resolution video pauses

1. Check the actual stream resolution in the player. If available, use **Auto** or a lower rendition while testing.
2. Play the same local file on the receiving device. If it cannot decode the file, use a compatible version. Changing the server cache does not add a missing decoder.
3. Try one stream and then several. A phone hosting a large local video reads it directly. Extra disk cache mainly helps repeated requests for supported online media.
4. When the host reports reduced buffering or cooling, allow it to recover. If several high-bitrate titles compete for airtime, consider a wired PC host or a smaller simultaneous stream limit.

## Adjust a busy host

Open **Server console → Overview** to see the current load. If playback competes with other work, try **Performance → Economy mode** and save. Keep your current stream limits during this first check. On Android, battery temperature and the system thermal status are separate readings. If the host is cooling down, let it recover before starting another stream. AFO does not change system thermal or battery settings.

See [Managing load](README.md) for the four states and limits. Test with your own Wi-Fi, several different titles and the highest video bitrate your household uses before raising the simultaneous stream count.

## Stop and update

Prefer **Overview → Power** on Windows or **Server → Stop server** on Android. Closing a browser does not shut down hosting. The optional Windows stop utility in the repository’s packaging folder interrupts active streams. Run `Stop AFO.cmd -CheckOnly` to inspect recognized Windows ports without stopping services.

Stop AFO before upgrading. Back up the Windows state folder under the same Windows account and save your original media separately. Keep the earlier release archive. Windows preview mode uses `%LOCALAPPDATA%\AFO-Explorer-Preview` and port 18978 for local viewing. Earlier standalone versions have separate data. There is no automatic migration from 3.x.

On Android, update in place with a matching signer. Downgrading can require uninstalling and losing app data. A copy of an older APK does not back up your profiles or permissions.


## Personal playback on a Windows server

On the connected phone or TV, choose **Profile → Create profile**. On desktop, choose **Profiles → Create profile**. Enter a unique name and optionally 6–8 digits, then select **Create and switch**. A viewer never receives admin privileges. Choose your profile each time you reconnect. Guest progress stays in the browser. A profile without a PIN is usable by other connected viewers. Set a PIN when creating the profile if you want a sign-in check.

## Search by title

Enter the title in Search. AFO can correct small mistakes, missing spaces and transposed letters. For example, **flinstone** can find **The Flintstones**. Include **movie** or **anime** and a release year to narrow the results. Use **Search “…” instead** to keep your exact wording. Results depend on the enabled catalogs and availability is checked when you choose Play.

## Passwords and PINs

Use 8–160 characters for the server admin password. Viewer accounts created on the phone use 6–160 characters. For a Windows-hosted viewer profile, the PIN remains optional. New PINs must be 6–8 digits. You can continue using an existing shorter PIN. The eight-digit device pairing code is separate.

## Network usage

Open **Server console → Overview → Network**. The live rates refresh every second and average the last two seconds. The download rate measures AFO provider data. The outgoing rate measures data sent to players, including local playback. A player that has already buffered the video may briefly show zero. The total adds bytes in both directions, so a downloaded video sent to a player contributes to both. It measures traffic handled by AFO, excluding other apps and direct external players.

Open **Performance** for the daily breakdown. A Windows owner can optionally enter a plan speed for a usage percentage. The counters work without entering a plan or running an internet test. The cache stores aggregate data for seven days. Clearing the cache resets the counters. With disk caching off, only the current session is counted.

## Player delivery

On the admin Network panel select **Profiles** or **Devices**. Shaded lines show the bytes sent in each of the past 30 seconds, newest at the right, using one scale across rows. Tap a point, hover, or use the arrow keys on the graph for exact readings. Rates use the last two seconds. Row totals include media and artwork since startup or counter reset. Android groups Wi-Fi devices by local address. Windows uses the paired client or the server PC. A guest or a client without a selected profile appears under Guest. A new address or pairing may create a new row.

Choose **7 days** to see daily delivery and totals by profile or device. With disk caching on, the server keeps minute totals for seven days across normal restarts. It encrypts the labels in the cache. The live rate starts over after a restart. A forced process exit can lose the last few seconds. History starts when this version is installed.

Signed-in admins can use **Performance → Clear usage history** without deleting cached media or watch progress. Clearing or disabling the cache also clears usage history. Downloads from shared providers are counted once at server level. Direct playback outside the server cannot be attributed.


## Viewer privacy on a PC server

Select a public profile to open it immediately. Choose a private profile to enter its PIN. A paired device still needs the profile PIN. New PINs have 6 to 8 digits. You can leave the PIN blank when creating a public profile. An admin can select **Profiles & roles → Set PIN** to protect an existing public profile. Switch to Guest when finished on a shared device. A private profile protects server access to personal progress. It does not hide the profile name or its usage from the server admin. Accounts on a phone acting as the server still use their own sign-in password.

## Local browser access

On the host PC, open http://127.0.0.1:8878/ for local playback or http://127.0.0.1:8878/admin for the console. On another device the HTTPS issuer must already be trusted to avoid a warning. Pairing is separate. A private address alone cannot establish browser trust. Do not continue past a warning. Use the app and check the server fingerprint, or configure browser trust on a device you manage. On a PC with a matching local CA, **Devices → Browser trust and certificates** shows the public certificate and expiration date. Protect the server files. Never distribute the server private key.

<img align="right" src="AFO-Central/helmet.png" alt="All for One helmet" width="104">

# All for One

**AFO · v4.4.0 preview**

A home media server for Windows and Android. Keep your library on one computer or a spare phone, then watch, read or listen from another screen on the same Wi-Fi.

[First setup](START-HERE.md) · [What's new](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Build guide](MAINTAINERS.md)

## What’s new in v4.4.0

- **Wi-Fi discovery** lets Android phones and TVs select a nearby AFO server. Manual address entry is still available.
- **Android TV and Google TV** use a client-only app. The portal links directly to the [latest TV APK on GitHub](https://github.com/NareshKr3-hash/All-for-One/releases/latest/download/AFO-TV.apk). Installation requires internet access.

- **Music** has a cover grid, text-only list, per-profile likes, a queue and playback while browsing. Search titles, artists, albums, genres and languages when tags are available.
- Open **Freefy** or **ListenFree** from **Music**. Resize Bar or Player by dragging an edge or corner, or switch to Full without reloading the site. See the [setup guide](SETUP.md) for website controls and local audio playback.
- **Smart Preloading** can prepare one selected movie on unmetered Wi-Fi to reduce startup delays.
- **Suggestions** follow the selected category. Use All to search across categories.
- **Manga** offers adjustable auto-scroll and on-device English text recognition with speech. Scanned text and voice quality vary by page and device.
- **Source Discovery** checks two public video catalogs on demand or weekly. The signed catalog ships with the build. Existing providers, personal shortcuts and priorities stay in place.

## Download v4.4.0

| Device | Download | Use |
| --- | --- | --- |
| Windows x64 | [AFO-Explorer.exe](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.4.0/AFO-Explorer.exe) | Portable server and player |
| Android 8+ phone or tablet | [Phone APK](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.4.0/All-for-One-v4.4.0.apk) | ARM phone server and player |
| Android TV or Google TV 8+ | [TV APK](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.4.0/All-for-One-TV-v4.4.0.apk) | TV client |

[Illustrated setup guide](SETUP.md) · [83-second setup video from v4.3.8](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.8/All-for-One-Setup-v4.3.8.mp4) · [SHA-256 checksums](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.4.0/SHA256.txt) · [Release notes](https://github.com/NareshKr3-hash/All-for-One/releases/tag/v4.4.0)

This preview is for private home networks. The Windows EXE is unsigned. Both APKs use the existing AFO development signer. [Review the security checks and limitations](SECURITY.md) before installing. GitHub’s source archives contain code only.

[![All for One device selection. Open the illustrated setup guide.](docs/setup/gate.png)](SETUP.md)

## Earlier changes in v4.3.9

**Keep watching while you browse.** On a Windows host, the desktop player puts search and recommendations beside the video. Switch to full screen for an unobstructed view. On phones, the player adapts to the smaller screen.

**Pick a chapter or a track.** Home shows five smoothly scrolling rows for movies, TV shows, anime, manga and music. Pause a row to browse at your own pace. Opening an album shows its track list. Choose a track to start playback.

**Reopen a running server.** Close the packaged Windows window to hide it in the notification area. Click the AFO tray icon or launch the EXE again to return. Use the server console to stop hosting.

[Upgrade and player instructions](START-HERE.md) · [Third-party notices](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.4.0/NOTICE.txt)

## What can I do with AFO?

| Feature | What it does |
| --- | --- |
| **Browse** | Search movies, TV, anime, manga and music. Try a title with a spelling mistake or narrow the results by year. |
| **Play** | Stream local files directly. Supported online players can try another source if playback stalls. Availability depends on the provider. |
| **Share** | Pair devices, create viewer profiles and resume from a saved position. On a Windows host, an optional PIN protects each private profile. |
| **Manage** | Set stream limits and cache sizes, watch server load, and revoke access from the admin console. |
| **Track usage** | Compare the last 30 seconds or seven days of player traffic by profile or device. Tap a point on the graph for an exact reading. |

## Run the Windows server from source

This repository contains the **source preview**. The installer database, signed apps, personal library and signing keys are excluded. A clean checkout supports browser playback. For Android build prerequisites, see the [build guide](MAINTAINERS.md).

On Windows, use Git and Python 3.12 with Tk support. Run the following in PowerShell.

```powershell
git clone https://github.com/NareshKr3-hash/All-for-One.git
Set-Location All-for-One
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r AFO-Central\requirements.txt
.\.venv\Scripts\python.exe AFO-Central\desktop.py
```

1. Choose **Standalone** for one PC, or select the private network adapter and choose **Host a server** for other devices.
2. Set your own admin password. Add files to the category folders under `%LOCALAPPDATA%\AFO-Explorer\Library`.
3. On the host, open [the player](http://127.0.0.1:8878/) or [the admin console](http://127.0.0.1:8878/admin). Both links work only on the server PC.

## Pair another screen

Open the HTTPS address shown on Home, usually `https://allforone.local:8843/`. If the name does not resolve, use the displayed IP address and port. Select **Phone or tablet**, **TV** or **Computer**, then **Continue in browser**. Browsers may show a certificate warning until they trust the host. See the [connection guide](START-HERE.md) before signing in.

- **Windows host** · In **Server console → Devices**, select **Create access code**. Enter the eight digits on the viewing device within three minutes. Each code works once.
- **Android host** · Android 8 or later can host without a PC. Use a viewer account created on that phone.

The packaged portal also offers experimental LG and Samsung developer options. The Android TV APK works on Android TV and Google TV only.

## Choose your limits

Open **Server console → Performance**. On compact screens use **More → Performance**. A family of six can watch at different times, so choose a limit based on simultaneous playback.

| Control | What it does |
| --- | --- |
| Automatic | Applies the host benchmark suggestion when saved. Also adjusts cache settings. |
| Hybrid | Starts with the suggested limits and lets you edit them. |
| Manual | Accepts 1–50 total slots. The quick choices are 2, 4, 6 and 8. |
| Limit each profile | Turn this off to share all available slots. Turn it on to reserve capacity for other viewers by limiting use per profile. |

The upper setting is an admission limit. CPU, storage, bitrate and Wi-Fi determine real capacity. A session can occupy a slot for about 25 seconds after the last transfer. Tabs on one device may share a slot. External providers, some native playback and legacy HTTP paths can use different accounting. Windows supports up to 24 viewer profiles. Profiles and stream slots are separate.

## 1080p and 4K playback

Choose a title in **Library**. Local video plays in the format and resolution of your file. AFO does not transcode it or create extra quality levels. For a stream with multiple renditions, leave **Quality** on **Auto** or select a resolution the source offers. The Android adaptive player adjusts its buffer using stream bitrate, estimated bandwidth and available device information.

Use the bitrate of your own videos to plan for several viewers. Five 4 Mb/s videos and one 12 Mb/s video require 32 Mb/s of media delivery before overhead. Wi-Fi must carry traffic between each device and the access point. A 4K label alone does not predict the bandwidth or decoding demand.

Large local phone videos stream from a single open file per request. They can play without filling the rolling cache. An unchanged cache meter on a large file is expected. A paired Android client using the Central media bridge can recover a dropped local Windows video by validating the file revision and the remaining byte range. Other browsers and external players have their own buffering and retry behavior.

## Managing load

**Overview** and **Performance** show the current host state. Server load refreshes about every six seconds. Network rates refresh every second. The server samples on demand, at most once every three seconds. **Performance → Economy mode → Save changes** limits predictive video buffering to one block from the start. Economy starts off. Automatic protection still works with any stream preset and never changes the saved limits.

| Status | Effect |
| --- | --- |
| Balanced | Adaptive read-ahead up to four 128 KiB blocks on Android or two 256 KiB video blocks on Windows |
| Reduced buffering | One predictive block. On the phone, optional player warm-up and parallel mirror races pause. |
| On demand | Predictive reads and new background media-cache writes pause. Requested data still streams. |
| Cooling down | The host also asks new managed viewers to wait and retry. Active sessions keep their slots under the existing limits. |

AFO waits at least 30 seconds after the last reading at the higher level before relaxing protection. The phone uses the Android thermal status when available and a separate battery reading. Light, moderate and severe or higher map to the three reduced-work states. AFO also uses battery readings of 38, 41 and 44 °C as conservative workload triggers. These application thresholds control buffering and admission only. The operating system remains responsible for hardware protection. A missing reading appears as unavailable.

On Windows, system CPU load of 80% reduces read-ahead and 93% switches to on-demand work. CPU load alone never blocks a new viewer. AFO uses supported processor temperature sensors with reported high or critical thresholds when available. Many PCs supply no such reading. AFO labels CPU load and temperature separately.

## Privacy and support

Trusted devices is the default. Keep management on the host unless you need **Security → Allow admin sign-in over private Wi-Fi**. Remote admin access is off by default. Keep the host on a private network and avoid port forwarding.

Local media works without a hosted AFO service. Online search and players contact third parties. Availability, advertisements, languages and editions vary. Use media and services you have permission to access.

- [First setup, pairing, troubleshooting and upgrades](START-HERE.md)
- [Access controls and reporting a security concern](SECURITY.md)
- [What stays on the host and what goes online](PRIVACY.md)
- [Changes and test coverage](CHANGELOG.md)
- [Bundled component notices](NOTICE.txt)

# All for One setup in pictures

[Download the v4.3.8 setup walkthrough, 83 seconds](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.8/All-for-One-Setup-v4.3.8.mp4) · [Get v4.3.9](https://github.com/NareshKr3-hash/All-for-One/releases/tag/v4.3.9) · [Troubleshooting](START-HERE.md)

The screenshots and video show the v4.3.8 setup flow. For the new tray, recommendations and playback controls see [the v4.3.9 guide](START-HERE.md).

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

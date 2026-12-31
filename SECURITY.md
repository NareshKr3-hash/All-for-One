# Security guide · 4.4.0 preview

## Local v4.4.0 package

Use the hashes in the accompanying local distribution and verify both APK signers as described below, substituting the local v4.4.0 filenames. The Windows executable remains unsigned. The v4.3.9 links below apply only to that release.

The discovery catalog contains data signed at build preparation time. Both hosts verify the signature and restrict destinations. Only direct same-host public MP4 samples qualify. The scanner rejects redirects and never loads a third-party script. The catalog signature cannot authenticate an altered executable. Existing iframe restrictions remain in place. The Android reader receives a speech-only message port in the host page, with an exact target origin.


AFO is designed for a trusted household LAN. Keep remote access, public tunnels and router port forwarding disabled. Use a separate network for untrusted guests. Keep Windows, Android and WebView updated.

## Choose client access

| Mode | What happens |
| --- | --- |
| Trusted devices | Default. Approve a device before remembering it. Trusted grants are limited to 90 days. |
| Private | New sessions require authentication. Use this on shared devices. |
| Open | Anyone who can reach the host on the network can access shared media. Use only when you accept that exposure. |

Changing modes clears trusted grants and disconnects paired clients. **Devices → Revoke** removes one device. Open mode allows a device to return as a new guest. Switch to Private or Trusted devices if that is undesirable. Existing Android grants without an issue date acquire a 90-day expiry during migration. Revoke them manually if you want approval again immediately.

## Owner access

First setup happens on the host. The owner password is separate from viewer credentials. Admin access over Wi-Fi is off by default. The owner can enable it under **Security → Allow admin sign-in over private Wi-Fi → Save admin access** on the host. Remote admins can manage devices, settings and shutdown. Turning this option off invalidates their current admin sessions. Use **Sign out all admins** to end every admin session, including your own. Viewer sessions remain separate.

Windows uses `127.0.0.1:8878` for local management. Android uses the built-in console. Use HTTPS on port 8843 for network clients. Verify the fingerprint on the host before sign-in. Leave the Android legacy HTTP sharing option off. USB inspection is for development and should remain off during normal use.

## Release checks for v4.3.9

[GitHub Release](https://github.com/NareshKr3-hash/All-for-One/releases/tag/v4.3.9) · [Download SHA256.txt](https://github.com/NareshKr3-hash/All-for-One/releases/download/v4.3.9/SHA256.txt)

The portable Windows x64 EXE is **unsigned**. Windows cannot verify a publisher signature for this build. Do not disable system protections to run it. Both Android APKs use the existing **All for One Prototype** signing certificate. The certificate SHA-256 fingerprint is

```text
40af6a94f1e9b0fdcdd4405d706b19ebeeffc66292c8d1d627a89e2d1c10295d
```

This identifies the Android package signer. The HTTPS server certificate has a separate fingerprint that you check on your own host.

### Check a download

In PowerShell, open the folder containing your download. Replace the file name below if you downloaded an APK.

```powershell
Get-FileHash -Algorithm SHA256 .\AFO-Explorer.exe
```

Compare the entire result with the matching entry in `SHA256.txt`. Stop if it differs. A checksum hosted alongside the file can detect corruption. It cannot independently verify the publisher. If you have Android SDK Build Tools, run `apksigner verify --verbose --print-certs All-for-One-v4.3.9.apk` and compare the **certificate SHA-256 digest** with the fingerprint above. Repeat with the TV APK as needed.

### What was checked

- Microsoft Defender reported no threats in the release EXE and two APKs during the local custom scan.
- [Android apksigner](https://developer.android.com/tools/apksigner) verified APK Signature Scheme v2 and v3 with the same signer for both apps. The compiled manifests disable app backup. The public builds exclude the developer’s legacy server certificates.
- The Windows executable passed its isolated startup self-test. Its embedded installer database matched the phone and TV downloads. Release checks inspected the package contents for private keys, server state, pairing files and test media.
- Automated tests on the Windows server code checked host-only setup, admin sign-in restrictions, revocation, unauthenticated library access, PIN checks, simultaneous playback, separate progress and usage history. The release portal served matching client files over isolated HTTPS.

These checks cover the published build and specific test scenarios. They do not constitute an independent security audit, test every device or establish the safety of third-party providers. The final public APKs were verified as packages. They were not installed on a physical phone or TV for this release check. Use the server only on a trusted LAN.

### Embedded playback

The packaged Windows player uses a separate WebView2 profile. It limits new windows, downloads and navigation, and filters known ad and tracker requests. Browsers use their own settings. AFO cannot guarantee every provider will suppress in-stream advertising or expose playback status. Use trusted sources and keep WebView2 or your browser updated.

## Reporting a security concern

Stop sharing if you suspect unexpected access. Sign out all admins and revoke affected devices. Send the maintainer a private report with the app version, platform, affected feature and a description of what you observed. If the repository offers **Report a vulnerability**, use that private channel. Otherwise contact the maintainer privately before posting details. Do not send credentials, session cookies, private keys, library files or live pairing codes.

This preview has functional checks for access controls and revocation. It has not had an independent security audit.

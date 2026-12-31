# Security guide · 4.3.8 preview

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

## Release integrity

The preview Windows executable is unsigned. The Android packages use the existing development signing identity to support in-place upgrades. Check the download origin. A checksum from the same archive can catch corruption but cannot independently establish who published the archive. Compare against a digest obtained through a separate trusted channel when available.

To check a file on Windows, open PowerShell in the extracted folder and run `Get-FileHash -Algorithm SHA256 .\AFO-Explorer.exe`. Compare the result to the matching line in `SHA256.txt`.

## Reporting a security concern

Stop sharing if you suspect unexpected access. Sign out all admins and revoke affected devices. Send the maintainer a private report with the app version, platform, affected feature and a description of what you observed. If the repository offers **Report a vulnerability**, use that private channel. Otherwise contact the maintainer privately before posting details. Do not send credentials, session cookies, private keys, library files or live pairing codes.

This preview has functional checks for access controls and revocation. It has not had an independent security audit.


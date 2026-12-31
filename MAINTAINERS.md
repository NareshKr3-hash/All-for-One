# Working with the AFO source

| Directory | Contents |
| --- | --- |
| `AFO-Central` | Python server and Windows launcher, browser client, admin console and TV interface |
| `android` | Android host and client, player, cache and web assets |
| `AndroidTV` | TV launcher and client using the shared Android connection screen |
| `packaging` | Reviewed Windows stop utilities for the distribution |

## Check the source

After installing the dependencies in the [README](README.md), run the following from the repository root. The buffer test also needs Node.js.

```powershell
.\.venv\Scripts\python.exe verify.py
.\.venv\Scripts\python.exe regression.py --source-only
node test-buffer.cjs
```

The tests use isolated identities and synthetic bytes. They cover pairing, concurrent requests, profile isolation, cache behavior, range delivery and history expiry. They do not measure real-world Wi-Fi capacity or playback quality. The full `regression.py` run also checks signed installer payloads and requires local build outputs.

## Private files

Use the root ignore file before staging code. Review the complete staged file list and diff. Ignore rules are not retroactive for tracked files. Keep signing tools and secrets, private state, pairing files, local device screenshots, local media and test outputs outside the repository. Android tools and signing directories in this workspace can be filesystem junctions.

Use an isolated build directory. The current APK signer is the same development identity used for in-place updates. Back it up privately. The build reads the existing keystore and password file and fails if the identity is missing. Never share either file. Plan a signing and upgrade strategy before distributing widely.

## Performance checks

Run `./test-heat.ps1` to test the Android pressure policy on the JDK. The thresholds are exercised with test inputs. The script leaves Android system settings alone. Windows requires psutil in both the development and PyInstaller environments for CPU monitoring. The offline provider tests in `regression.py` cover changed editions, reads across block boundaries, old cache keys and persistent replay.

For an endurance check use temporary identities, isolated library entries and a silent video with a known length, frame count and byte digest. Verify the full byte range and decode every loop. Record the client count, elapsed time, per-range latency and delivery deadlines separately from playback startup. Repeat with different titles larger than the rolling cache. Stop load on thermal distress. Keep test credentials and instrumentation packages out of the distribution.

### 4.3.0 high-resolution checks

Run `node test-buffer.cjs` for adaptive buffer tests and `python verify.py` for the HTTPS range and file revision checks. Test valid seeks on a reused connection, a short read, a changed file, invalid ranges and device revocation. A reconnect must use the original revision, content type and exact remaining byte interval.

For the LAN run, record the client IP observed by each host and verify the phone's Wi-Fi route. Keep USB forwarding and reverse forwarding off. Only temporary fixture media and isolated accounts should be in the test library. Distinguish the count of authenticated sessions from the count of physical client devices. A missed one-second delivery deadline can be absorbed by the player buffer. Report displayed playback stalls separately from network timing.

## Building the distribution

The public checkout can run the Windows Python server and browser UI without the installer database. Building the full distribution requires additional local inputs. Keep these out of version control.

- Use PowerShell 7, a Python 3.12 environment named `buildenv` with the server requirements and PyInstaller, JDK 17, Android SDK platform 35 and compatible Android build tools.
- The Android scripts expect a JDK under `android/tools/jdk*`, the platform JAR under `android/tools/android-35`, and build tools under `android/tools/android-15`. See `android/build.ps1` for the paths to NanoHTTPD, ZXing, SLF4J, JmDNS and libtorrent4j including the native libraries.
- Provide your own private signing identity under `android/signing`. The scripts expect `test.jks` and `test.pass`. Use a separate development device for builds signed with a different identity.
- Use the standard **Connect to server** screen for a new installation. Public builds require no preconfigured server certificate. The older Central shortcut is limited to private builds with a configured host.
- Full packages also require the local LG and Samsung launcher artifacts in both `AFO-Central/Clients` and `android/assets/lan340`. OCR language data, compiled filter lists and playback test media are separate build inputs. The source checkout omits them.

### Build order for v4.3.8

1. Run `./AndroidTV/build.ps1`. Use `Push-Location` and `Pop-Location` around each Android script to return to the project root.
2. Copy the signed TV APK to `android/assets/lan340/tv.apk`, then run `./android/build.ps1`.
3. Run `python refreshdb.py` to build the installer database and update the package checksums. Run `python verify.py`, `python regression.py` and the buffer and thermal tests.
4. Run `./package438.ps1` to build and self-test the Windows executable.
5. The release maintainer runs `python release438.py` with the previous APK and rollback archive available locally. This step checks the signing identity and archive hashes. Check the ZIP contents before distributing any build.

Publishing source and distributing binaries are separate steps. Review bundled components, notices and installer origins before distributing a package. Keep security reports private.

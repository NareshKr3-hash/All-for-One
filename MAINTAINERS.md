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
.\.venv\Scripts\python.exe AFO-Central/test_desktop.py
node AFO-Central/test_player.js
node test440.cjs
.\.venv\Scripts\python.exe test440.py
```

The optional player test requires Node.js with Playwright and Chrome. It uses simulated provider frames for switching, resume, shelf motion, reduced motion and responsive layout checks.

The tests use isolated identities and synthetic bytes. They cover pairing, concurrent requests, profile isolation, cache behavior, range delivery and history expiry. They do not measure real-world Wi-Fi capacity or playback quality. The full `regression.py` run also checks signed installer payloads and requires local build outputs.

## Source catalog and reader

Keep the two copies of sources440.json identical. Signature verification covers the base64-decoded catalog bytes using ECDSA P-256 with SHA-256. Changes require a reviewed release, signing the new data and updating the public key and host allowlists in both implementations. Keep any signing keys out of the source tree. The source checks use stub probes. The browser tests use real English OCR and simulate the voice. The source checkout omits the English language data. Without it, `test440.cjs` reports the image-to-speech check as skipped and still runs the reader and playback tests. For full coverage, set `AFO_OCR_ASSETS` to a directory containing `eng.traineddata.gz`, `tesseract.min.js`, `worker.min.js` and `tesseract-core-lstm.wasm.js`. Setting that variable makes a missing asset a test failure.

Install TinyTag from the server requirements. Windows packaging also needs the same local Tesseract worker, LSTM WASM loader, English data and license files used by the Android host.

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
- Full packages also require the local LG and Samsung launcher artifacts in both `AFO-Central/Clients` and `android/assets/lan340`. Supply the OCR language data and filter files with their notices. Keep personal files and test media out of the public build directory. Ordinary Android builds stage explicit resource and asset lists. Keep those lists in sync when adding UI files. Only the optional private build switch includes legacy resources and personal host bindings. Never distribute a private build.
- The packaged Windows tray uses the .NET Framework C# compiler and Microsoft WebView2 SDK 1.0.4402.50. `build-tray.ps1` checks the NuGet archive digest and Microsoft signatures. The installed player requires the WebView2 Runtime.

### Build order for v4.4.0

1. Run `./AndroidTV/build.ps1`. Use `Push-Location` and `Pop-Location` around each Android script to return to the project root.
2. Run `./android/build.ps1`.
3. Run `python refreshdb.py` to build the installer database and update the package checksums. Run `python verify.py`, `python regression.py` and the buffer and thermal tests.
4. Run `./package440.ps1` to build and self-test the Windows executable.
5. The release maintainer runs `python release440.py` to check the expected AFO update signer, nested installers, notices, links and offline ZIP hashes. A private fork needs its own signer fingerprint for this check.
6. Review the files in `dist-440/public`. Publish the three binaries, `NOTICE.txt` and their separate `SHA256.txt`. Verify the public downloads against those hashes. The offline ZIP has its own manifest.

Upload both the versioned TV APK and its identical `AFO-TV.apk` alias with every latest release. The portal uses the stable GitHub URL to download the alias.

Publishing source and distributing binaries are separate steps. Review bundled components, notices and installer origins before distributing a package. Keep security reports private.

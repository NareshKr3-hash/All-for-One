# AFO data and privacy · 4.4.0 preview

## Music, reading and source checks

Choosing Freefy or ListenFree loads only the selected site (freefy.app or listenfree.in) in a sandboxed, separate-origin frame. Your browser contacts that service and its providers directly. They receive ordinary browser requests and any searches you enter there. AFO does not pass the AFO search text, profile or server key, read the frame, proxy its audio, or count it in server usage. Closing the frame or switching sites stops the previous session. Website storage follows your browser's privacy settings and can persist across AFO profiles.

Song metadata comes from local tags or the selected provider. Cover requests can contact online artwork services. The phone host may request Internet Archive covers directly. Likes and the selected view stay in client storage under the current profile. The playing queue is temporary. Audio chosen with Open audio files or Open file plays from this tab. AFO does not upload those files or save their playback history. Reloading or changing profiles releases them.

The new English narration path recognizes page text on the viewing device and requests a local voice. Page images still come from their source. Existing optional translation tools have separate network behavior.

The optional source scan contacts media.fsfe.org and peertube.debian.social for public video metadata and small MP4 headers. Each service sees the server's network address. Scans send no library searches or profile names. The host keeps approvals and the latest successful video references between restarts. The dashboard shows the last seven days of checks. A manual scan can use mobile data. Existing hosts start with scheduling off.


## At home

AFO serves selected files over your private network. The host can see connected devices and active titles. Viewer profiles organize preferences and progress. They share the selected media library. Use separate operating system or browser accounts where needed.

Windows keeps server state under `%LOCALAPPDATA%\AFO-Explorer`. The profile database uses an encrypted snapshot protected by the Windows account. Library source files remain in their original formats. Android keeps app settings and profile credentials in app-private storage and retains permissions to the media you select. This is not a guarantee that every file or cache is encrypted at rest.

Browsers and embedded players can store cookies, playback information, local lists, themes and settings. Trusted devices can reconnect for up to 90 days. Owner sessions have a one-hour lifetime. Saved player preferences and third-party history may outlast an AFO session.

The host samples local workload information for buffering decisions. The admin console shows available CPU or thermal readings, including battery temperature on Android. AFO stores the Economy preference locally. CPU and thermal readings stay local and are not archived.

The Windows tray player stores its WebView2 profile under `%LOCALAPPDATA%\AFO-Explorer\WebView`, separately from your usual browser. The Windows-hosted interface keeps rotation and automatic switching preferences in local browser storage for the selected profile. Supported embedded playback positions use tab session storage, separated by profile, title and episode. A new tab or another device may require manual seeking.

## Online features

- Search terms go to enabled services directly or through a paired PC. Artwork and metadata can involve external providers.
- Providers can receive the network IP, requested title, episode, timing, headers and player interactions. AFO can check multiple providers during selection and fallback.
- Quick start can contact a provider and buffer a matching title before you press Play. Disable it in the phone's advanced search settings if preferred.
- Some Android sources run without iframe sandboxing. Use **Settings → Sources & privacy → Use sandboxed video players only** to exclude those choices. The setting preserves individual provider preferences. Sandboxed players still contact the internet.
- Torrent features can expose an IP address to peers and upload pieces. Usenet and other configured services receive requests made through them. Use only authorized services.
- Personal website shortcuts can open a separate browser. AFO cannot control the data practices or ads of external websites.

## Your controls

Use **Local search only** on Android to avoid online title searches. For local-only use, select local files, disable quick start and avoid external sources. Review sharing in **Server**, revoke unused devices in **Devices**, clear supported cached media in **Storage & cache**, and sign out on shared devices. Clearing media cache leaves accounts and history intact. Clearing browser site data removes local browser preferences and may require pairing again.

Keep credentials, pairing codes, device identifiers, history, local paths and private screenshots out of public Git issues. See [Security](SECURITY.md).


## Network meter and covers

A server with disk caching enabled stores aggregate minute totals and peak download rates for up to seven days in the streaming cache. These rows omit profile names, addresses, titles and URLs. Clearing or disabling the cache erases them. The Windows owner can save a plan speed separately. AFO counts provider search data, artwork and media payloads. Other apps, direct embedded players and protocol overhead are excluded. A submitted title can be corrected locally or retried in shortened or alternate form with enabled catalogs. The original spelling is always available.

The Network panel uses only server transfer counters. Viewing it makes no request to a speed test service. The total includes incoming provider data and outgoing player delivery.

On Windows hosts, loading recommendations can request video artwork from MetaHub, manga covers from MangaDex and album art from Internet Archive before a search. The host requests covers using title or catalog IDs. Review the corresponding providers under Sources to control those requests. Rotation can bring more covers into view. The Android launcher requests only the fixed featured IDs on unmetered networks with Data Saver off. The launcher's Settings switch disables those image requests. The provider sees the requesting host's network address and the requested artwork IDs.

## Player delivery

On the admin Network panel select **Profiles** or **Devices**. Shaded lines show the bytes sent in each of the past 30 seconds, newest at the right, using one scale across rows. Tap a point, hover, or use the arrow keys on the graph for exact readings. Rates use the last two seconds. Row totals include media and artwork since startup or counter reset. Android groups Wi-Fi devices by local address. Windows uses the paired client or the server PC. A guest or a client without a selected profile appears under Guest. A new address or pairing may create a new row.

Choose **7 days** to see daily delivery and totals by profile or device. With disk caching on, the server keeps minute totals for seven days across normal restarts. It encrypts the labels in the cache. The live rate starts over after a restart. A forced process exit can lose the last few seconds. History starts when this version is installed.

Signed-in admins can use **Performance → Clear usage history** without deleting cached media or watch progress. Clearing or disabling the cache also clears usage history. Downloads from shared providers are counted once at server level. Direct playback outside the server cannot be attributed.

## Smart Preloading

On a Windows host, open Profiles and turn Smart Preloading on or off for this viewer on this device. It starts enabled. AFO checks the Windows Wi-Fi cost profile. Paired Android clients also check their own Wi-Fi, Data Saver and thermal state. Paired browsers without a verified network signal skip speculative requests. AFO skips warm-up during active server streams, elevated load or economy mode.

A short hover, keyboard focus or recommendation selection can look up one movie ID through the existing catalog before Play. Embedded players still control their video buffers. For supported direct sources AFO targets about six seconds, up to 4 MiB within cache limits. Unknown durations get one initial block. Local files use the operating system's file cache. Speculative reads use data and can contact the enabled catalog or direct source. They do not record watch progress. The standalone Android host uses its existing single-match player preparation setting, now limited to unmetered Wi-Fi.

## Music catalog

Submitting a Music search to an enabled catalog sends the search phrase to itunes.apple.com, using the India storefront. Central makes that request for paired clients. Standalone Android uses the phone connection. Results retain text, genre, year and duration for up to ten minutes in memory. AFO does not request Apple previews, store artwork or tracks. Turn off the Apple provider or use local-only search to avoid these lookups.

AFO keeps up to 300 song preferences and 2,500 imported video matches per profile on the current device. Preferences contain song details, the chosen source and any saved video ID. Imports store normalized title and artist keys with video IDs. Anyone with access to browser storage may be able to read these. Use **Clear list** to remove imports and **Edit video link** to remove an individual link.

When the Windows owner enables YouTube search, selecting a song can send its title and artist to Google’s YouTube Data API. AFO includes a channel filter if configured. Public result IDs are checked against the imported collection on the device. The collection stays on the device. AFO allows up to eight uncached searches per minute and 90 per rolling day per server process. Google’s own quotas apply. Importing a list alone makes no request to YouTube.

With a shared playlist configured, the host uses its API key and playlist ID to request up to ten pages of playlist metadata. Title and artist matching then runs locally. Only connect a playlist that can be shared with all viewers, including any unlisted entries. Matching clients receive video IDs, titles and uploader names. The server keeps responses in memory for up to ten minutes. AFO stores the YouTube-first preference per device and profile. Neither the API key nor the playlist ID is included in the catalog response.

Opening a matched video contacts YouTube’s privacy-enhanced player. It receives the video ID, IP, browser information and the AFO origin, which can include the server address and port. AFO omits the original share URL, profile and pairing details.

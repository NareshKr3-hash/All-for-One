# AFO data and privacy · 4.3.9 preview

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

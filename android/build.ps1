param([switch]$PrivateBuild)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:JAVA_HOME=(Get-ChildItem .\tools\jdk* -Directory | Select-Object -First 1).FullName
$jdk="$env:JAVA_HOME\bin"
$bt="$PSScriptRoot\tools\android-15"
$sdk="$PSScriptRoot\tools\android-35\android.jar"
function Invoke-BuildTool($exe) {
    & $exe @args
    if ($LASTEXITCODE -ne 0) { throw "$exe failed" }
}
New-Item -ItemType Directory -Force build,build\classes4400,build\dex,signing | Out-Null
# Keep private host bindings, fixtures and local data out of ordinary builds.
$resources='res'
$packageAssets='assets'
if(!$PrivateBuild){
    $stage=Join-Path $PSScriptRoot ('build/public-'+[guid]::NewGuid().ToString('N'))
    $inputs=@(
    'assets/NOTICE.txt',
    'assets/adaptive.js',
    'assets/adguard-compiler.txt',
    'assets/adguard-license.txt',
    'assets/adguard-source.gz',
    'assets/adguard.bin',
    'assets/admin.html',
    'assets/admin.js',
    'assets/app.js',
    'assets/art.png',
    'assets/core.js',
    'assets/eng.traineddata.gz',
    'assets/experience440.css',
    'assets/explorer.css',
    'assets/helmet.png',
    'assets/host-links.js',
    'assets/index.html',
    'assets/lan340/lg.ipk',
    'assets/lan340/samsung.zip',
    'assets/lan340/themes.js',
    'assets/lan340/tv.apk',
    'assets/lan340/welcome.html',
    'assets/launch401.css',
    'assets/launch401.html',
    'assets/launch401.js',
    'assets/music440.js',
    'assets/nexus.js',
    'assets/options.js',
    'assets/picture.js',
    'assets/playback.js',
    'assets/profiles.js',
    'assets/reader440.js',
    'assets/recovery.js',
    'assets/release.js',
    'assets/remote.js',
    'assets/sources440.json',
    'assets/studio.js',
    'assets/tesseract-core-lstm.wasm.js',
    'assets/tesseract.min.js',
    'assets/tesseract.min.js.LICENSE.txt',
    'assets/themes.js',
    'assets/titles.js',
    'assets/worker.min.js',
    'assets/worker.min.js.LICENSE.txt',
    'res/drawable-nodpi/helmet.png',
    'res/drawable/mark.xml',
    'res/mipmap-anydpi-v26/launcher.xml',
    'res/xml/network.xml'
    )
    foreach($relative in $inputs){
        $dest=Join-Path $stage $relative
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest)|Out-Null
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $relative) -Destination $dest
    }
    $resources=Join-Path $stage 'res'
    $packageAssets=Join-Path $stage 'assets'
}
Invoke-BuildTool "$bt\aapt2.exe" compile --dir $resources -o build\res.zip
Invoke-BuildTool "$bt\aapt2.exe" link -I $sdk --manifest AndroidManifest.xml --java build -A $packageAssets -0 mp4 -0 mp3 -0 gz -0 apk -0 ipk -0 zip -0 html -0 js -o build\base.apk build\res.zip
$files=(Get-ChildItem src\*.java).FullName
Invoke-BuildTool "$jdk\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $sdk -classpath "tools\lt160\libtorrent4j.jar;tools\zxing310.jar;tools\nano.jar;tools/lan340/slf4j-api-1.7.36.jar;tools/lan340/slf4j-nop-1.7.36.jar;tools/lan340/jmdns-3.5.10.jar;$bt\core-lambda-stubs.jar" -d build\classes4400 build\app\allforone\host\R.java @files
Invoke-BuildTool "$jdk\jar.exe" cf build\app.jar -C build\classes4400 .
Invoke-BuildTool "$jdk\java.exe" -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $sdk --output build\dex build\app.jar tools/lan340/slf4j-api-1.7.36.jar tools/lan340/slf4j-nop-1.7.36.jar tools/lan340/jmdns-3.5.10.jar tools\zxing310.jar tools\nano.jar tools\lt160\libtorrent4j.jar
Invoke-BuildTool "$jdk\jar.exe" uf build\base.apk -C build\dex classes.dex -C tools\lt160 lib
python normalize_assets.py build/base.apk
if ($LASTEXITCODE) { throw "AFO installer assets failed verification" }
Invoke-BuildTool "$bt\zipalign.exe" -f 4 build\base.apk build\aligned.apk
if (!(Test-Path signing\test.jks) -or !(Test-Path signing\test.pass)) {
    throw 'Missing local update signing identity. Restore it from secure storage. A new key cannot update existing installs.'
}
$apk="$PSScriptRoot\..\All-for-One-v4.4.0.apk"
Invoke-BuildTool "$jdk\java.exe" -jar "$bt\lib\apksigner.jar" sign --ks signing\test.jks --ks-pass file:signing\test.pass --out $apk build\aligned.apk
Invoke-BuildTool "$jdk\java.exe" -jar "$bt\lib\apksigner.jar" verify --verbose $apk
Get-FileHash -Algorithm SHA256 $apk

param([switch]$PrivateBuild)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$jdk=(Get-ChildItem ../android/tools/jdk* -Directory|Select-Object -First 1).FullName+'\bin'
$bt=(Resolve-Path ../android/tools/android-15).Path
$sdk=(Resolve-Path ../android/tools/android-35/android.jar).Path
function Invoke-TVTool($exe){& $exe @args;if($LASTEXITCODE){throw "$exe failed"}}
New-Item -ItemType Directory -Force build/classes,build/dex,res/drawable-xhdpi|Out-Null
Copy-Item ../android/res/drawable-nodpi/helmet.png res/drawable/helmet.png -Force
Add-Type -AssemblyName System.Drawing
$banner=New-Object System.Drawing.Bitmap(320,180)
$g=[System.Drawing.Graphics]::FromImage($banner)
$icon=[System.Drawing.Image]::FromFile((Resolve-Path res/drawable/helmet.png))
$g.Clear([System.Drawing.Color]::FromArgb(10,26,33))
$g.DrawImage($icon,15,26,120,128)
$font=New-Object System.Drawing.Font('Segoe UI',26,[System.Drawing.FontStyle]::Bold)
$g.DrawString('AFO TV',$font,[System.Drawing.Brushes]::Aquamarine,145,62)
$banner.Save("$PWD\res\drawable-xhdpi\banner.png",[System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose();$font.Dispose();$icon.Dispose();$banner.Dispose()
# Keep private host bindings, fixtures and local data out of ordinary builds.
$resources='res'
$packageAssets='assets'
if(!$PrivateBuild){
    $stage=Join-Path $PSScriptRoot ('build/public-'+[guid]::NewGuid().ToString('N'))
    $inputs=@(
    'res/drawable-xhdpi/banner.png',
    'res/drawable/helmet.png'
    )
    foreach($relative in $inputs){
        $dest=Join-Path $stage $relative
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest)|Out-Null
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $relative) -Destination $dest
    }
    $resources=Join-Path $stage 'res'
    $packageAssets=Join-Path $stage 'assets'
}
Invoke-TVTool "$bt\aapt2.exe" compile --dir $resources -o build/res.zip
Invoke-TVTool "$bt\aapt2.exe" link -I $sdk --manifest AndroidManifest.xml --java build -o build/base.apk build/res.zip
# Isolate the TV classpath from stale classes in previous builds.
$clientClasses=Join-Path $PSScriptRoot ('build/client-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $clientClasses | Out-Null
Invoke-TVTool "$jdk\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $sdk -classpath "$bt\core-lambda-stubs.jar" -d $clientClasses build/app/allforone/tv/R.java Television.java ../android/src/PhoneClient.java ../android/src/Guard.java ../android/src/ReaderVoice.java
Invoke-TVTool "$jdk\jar.exe" cf build/app.jar -C $clientClasses .
Invoke-TVTool "$jdk\java.exe" -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $sdk --output build/dex build/app.jar
Invoke-TVTool "$jdk\jar.exe" uf build/base.apk -C build/dex classes.dex
Invoke-TVTool "$bt\zipalign.exe" -f 4 build/base.apk build/aligned.apk
$apk="../All-for-One-TV-v4.4.0.apk"
Invoke-TVTool "$jdk\java.exe" -jar "$bt\lib\apksigner.jar" sign --ks ../android/signing/test.jks --ks-pass file:../android/signing/test.pass --out $apk build/aligned.apk
Invoke-TVTool "$jdk\java.exe" -jar "$bt\lib\apksigner.jar" verify $apk
Get-FileHash $apk

$ErrorActionPreference='Stop'
$base=Join-Path $PSScriptRoot 'build\afo-shell'
$sdk=Join-Path $base 'sdk'
$artifacts=Join-Path $base 'app'
New-Item -ItemType Directory -Force $artifacts|Out-Null
$archive=Join-Path $base 'webview2.zip'
if(!(Test-Path $archive)){
 Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg' -OutFile $archive
}
if((Get-FileHash -LiteralPath $archive).Hash -ne 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'){throw 'WebView2 SDK checksum mismatch'}
Expand-Archive -LiteralPath $archive -DestinationPath $sdk -Force
foreach($f in 'lib\net462\Microsoft.Web.WebView2.Core.dll','lib\net462\Microsoft.Web.WebView2.WinForms.dll','runtimes\win-x64\native\WebView2Loader.dll'){
 $file=Join-Path $sdk $f
 if((Get-AuthenticodeSignature -LiteralPath $file).Status -ne 'Valid'){throw 'WebView2 signature mismatch'}
 Copy-Item -LiteralPath $file -Destination $artifacts -Force
}
Copy-Item -LiteralPath (Join-Path $sdk 'LICENSE.txt') -Destination (Join-Path $artifacts 'WebView2-LICENSE.txt') -Force
foreach($f in 'AFO-Central\helmet.png','AFO-Central\player-controls.js','android\assets\adguard.bin','android\assets\adguard-source.gz','android\assets\adguard-compiler.txt','android\assets\adguard-license.txt'){
 Copy-Item -LiteralPath (Join-Path $PSScriptRoot $f) -Destination $artifacts -Force
}
# Embed the same helmet in both executable resources, the tray and Windows shortcuts.
Add-Type -AssemblyName System.Drawing
$ico=Join-Path $artifacts 'All-for-One.ico'
$logo=[Drawing.Bitmap]::new((Join-Path $PSScriptRoot 'AFO-Central\helmet.png'))
$sizes=16,20,24,32,40,48,64,96,128,256
$iconStream=[IO.MemoryStream]::new()
$writer=[IO.BinaryWriter]::new($iconStream)
try {
 $writer.Write([UInt16]0); $writer.Write([UInt16]1); $writer.Write([UInt16]$sizes.Count)
 $offset=6+16*$sizes.Count
 foreach($sz in $sizes) {
  $bmp=[Drawing.Bitmap]::new($sz,$sz)
  $g=[Drawing.Graphics]::FromImage($bmp)
  $png=[IO.MemoryStream]::new()
  try {
   $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
   $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
   $g.DrawImage($logo,0,0,$sz,$sz)
   $bmp.Save($png,[Drawing.Imaging.ImageFormat]::Png)
   $writer.Write([byte]($sz%256)); $writer.Write([byte]($sz%256))
   $writer.Write([UInt16]0); $writer.Write([UInt16]1); $writer.Write([UInt16]32)
   $writer.Write([Int32]$png.Length); $writer.Write([Int32]$offset)
   $entry=$iconStream.Position
   $iconStream.Position=$offset
   $writer.Write($png.ToArray())
   $offset=$iconStream.Position
   $iconStream.Position=$entry
  } finally {$png.Dispose(); $g.Dispose(); $bmp.Dispose()}
 }
 [IO.File]::WriteAllBytes($ico,$iconStream.ToArray())
} finally {$logo.Dispose();$writer.Dispose();$iconStream.Dispose()}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe "/win32icon:$ico" /platform:x64 /optimize+ "/out:$artifacts\AFO-Tray.exe" "/reference:$artifacts\Microsoft.Web.WebView2.Core.dll" "/reference:$artifacts\Microsoft.Web.WebView2.WinForms.dll" /reference:System.Drawing.dll /reference:System.Windows.Forms.dll (Join-Path $PSScriptRoot 'AFO-Central\Tray.cs')
if($LASTEXITCODE){throw 'AFO tray build failed'}

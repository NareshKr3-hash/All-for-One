$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$py=(Resolve-Path buildenv/Scripts/python.exe).Path
# Only these named UI files and the installer DB belong in the executable.
$assets=foreach($name in 'admin.html','admin.js','music440.js','reader440.js','experience440.css','sources440.json','host-links.js','art.png','client.js','titles.js','discover.js','explorer.css','explorer.js','helmet.png','index.html','installers.sqlite','themes.js','tv.html','tv.js','welcome.html'){
    Get-Item -LiteralPath (Join-Path AFO-Central $name)
}
& (Join-Path $PSScriptRoot 'build-tray.ps1')
$tray=Join-Path $PSScriptRoot 'build\afo-shell\app'
$params=@()
foreach($name in 'AFO-Tray.exe','All-for-One.ico','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2-LICENSE.txt','player-controls.js','helmet.png','adguard.bin','adguard-source.gz','adguard-compiler.txt','adguard-license.txt'){
    $params+='--add-data';$params+=((Join-Path $tray $name)+';shell')
}
# Include the interpreter's public CA blocklist if this Python distribution has one.
$blocklist=& $py -c "import sysconfig,pathlib;print(pathlib.Path(sysconfig.get_path('stdlib'))/'codex-rejected-cas.pem')"
if($LASTEXITCODE){throw 'Python environment unavailable'}
if(Test-Path -LiteralPath $blocklist){
    if((Get-Content -Raw -LiteralPath $blocklist) -match 'PRIVATE KEY'){throw 'Unexpected key material'}
    $params+='--add-data';$params+=($blocklist+';.')
}
foreach($name in 'worker.min.js','tesseract-core-lstm.wasm.js','eng.traineddata.gz','tesseract.min.js','worker.min.js.LICENSE.txt','tesseract.min.js.LICENSE.txt'){
    $params+='--add-data'; $params+=((Join-Path $PSScriptRoot "android/assets/$name")+';.')
}
foreach($file in $assets){$params+='--add-data';$params+=($file.FullName+';.')}
& $py -m PyInstaller --clean --onefile --noconfirm --windowed --icon (Join-Path $tray 'All-for-One.ico') --distpath dist-440 --name AFO-Explorer --collect-all zeroconf --collect-all tinytag --copy-metadata tinytag @params AFO-Central/desktop.py *> package.log
if($LASTEXITCODE){Get-Content package.log -Tail 14;throw 'packaging failed'}
$env:AFO_EXPLORER_STATE=(Join-Path $PWD 'check-exe')
$proc=Start-Process -FilePath (Resolve-Path dist-440/AFO-Explorer.exe).Path -ArgumentList '--self-test' -Wait -PassThru -WindowStyle Hidden
if($proc.ExitCode -or !(Test-Path check-exe/buildcheck.json)){throw 'Self-test failed'}
Get-Content check-exe/buildcheck.json | ConvertFrom-Json | Select-Object version,@{Name='Samples';Expression={$_.rows.Count}}
Get-FileHash dist-440/AFO-Explorer.exe

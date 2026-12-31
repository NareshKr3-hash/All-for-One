$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$py=(Resolve-Path buildenv/Scripts/python.exe).Path
# Only these named UI files and the installer DB belong in the executable.
$assets=foreach($name in 'admin.html','admin.js','host-links.js','art.png','client.js','titles.js','discover.js','explorer.css','explorer.js','helmet.png','index.html','installers.sqlite','themes.js','tv.html','tv.js','welcome.html'){
    Get-Item -LiteralPath (Join-Path AFO-Central $name)
}
$params=@()
# Include the interpreter's public CA blocklist if this Python distribution has one.
$blocklist=& $py -c "import sysconfig,pathlib;print(pathlib.Path(sysconfig.get_path('stdlib'))/'codex-rejected-cas.pem')"
if($LASTEXITCODE){throw 'Python environment unavailable'}
if(Test-Path -LiteralPath $blocklist){
    if((Get-Content -Raw -LiteralPath $blocklist) -match 'PRIVATE KEY'){throw 'Unexpected key material'}
    $params+='--add-data';$params+=($blocklist+';.')
}
foreach($file in $assets){$params+='--add-data';$params+=($file.FullName+';.')}
& $py -m PyInstaller --clean --onefile --noconfirm --windowed --distpath dist-438 --name AFO-Explorer --collect-all zeroconf @params AFO-Central/desktop.py *> package.log
if($LASTEXITCODE){Get-Content package.log -Tail 14;throw 'packaging failed'}
$env:AFO_EXPLORER_STATE=(Join-Path $PWD 'check-exe')
$proc=Start-Process -FilePath (Resolve-Path dist-438/AFO-Explorer.exe).Path -ArgumentList '--self-test' -Wait -PassThru -WindowStyle Hidden
if($proc.ExitCode -or !(Test-Path check-exe/buildcheck.json)){throw 'Self-test failed'}
Get-Content check-exe/buildcheck.json | ConvertFrom-Json | Select-Object version,@{Name='Samples';Expression={$_.rows.Count}}
Get-FileHash dist-438/AFO-Explorer.exe

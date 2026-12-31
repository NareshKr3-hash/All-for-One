[CmdletBinding()]
param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$ports = @(8787,8843,8878,8899,18843,18878,18943,18978)
function Get-AfoListeners {
    Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in $ports }
}
function Test-AfoOwner($process, $bindings) {
    if (!$process -or !$process.ExecutablePath) { return $false }
    if ($process.ExecutablePath -in @((Join-Path $PSScriptRoot 'Explorer\dist\AFO-Explorer.exe'), (Join-Path $PSScriptRoot 'AFO-Explorer.exe'))) { return $true }
    if ($process.Name -notin @('python.exe','pythonw.exe','AFO-Explorer.exe')) { return $false }
    if ($process.Name -ne 'AFO-Explorer.exe' -and $process.CommandLine -notmatch '(?i)(?:^|[\\/"\s])(?:signin\.pyw|central\.py|testserver\.py|server\.py|launcher\.py)(?=["\s]|$)') { return $false }
    foreach ($entry in $bindings) {
        if ($entry.LocalPort -notin @(8787,8878,18878,18978) -or $entry.LocalAddress -notin @('127.0.0.1','0.0.0.0')) { continue }
        try {
            $uri = 'http://127.0.0.1:'+$entry.LocalPort+'/'
            $page = Invoke-WebRequest -UseBasicParsing -Uri $uri -TimeoutSec 3 -MaximumRedirection 0
            if ($page.Content -match '(?i)<title>[^<]*(All for One|AFO (Central|Explorer))') { return $true }
        } catch { continue }
    }
    return $false
}
$found = @(Get-AfoListeners)
foreach ($group in ($found | Group-Object OwningProcess)) {
    $owner = [int]$group.Name
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$owner"
    $names = ($group.Group.LocalPort | Sort-Object -Unique) -join ', '
    if (!(Test-AfoOwner $proc $group.Group)) {
        Write-Warning "Leaving unverified process $owner on TCP $names alone."
        continue
    }
    Write-Host "AFO on Windows - PID $owner - TCP $names"
    if (!$CheckOnly) {
        $again = Get-CimInstance Win32_Process -Filter "ProcessId=$owner"
        if ($again -and ($again.CreationDate -eq $proc.CreationDate) -and
            (Get-AfoListeners | Where-Object { $_.OwningProcess -eq $owner })) {
            Stop-Process -Id $owner -ErrorAction Stop
            Write-Host 'Stopped the AFO host.'
        }
    }
}
if (!$CheckOnly -and $found.Count) { Start-Sleep -Seconds 1 }
$left = @(Get-AfoListeners)
if ($left.Count) {
    $left | Format-Table LocalAddress,LocalPort,OwningProcess -AutoSize
    if (!$CheckOnly) { exit 2 }
} else { Write-Host "No Windows listeners on AFO TCP ports $($ports -join ', ')." }


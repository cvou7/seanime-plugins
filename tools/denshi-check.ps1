# Opens Seanime Denshi against the TEST data (dronebat) for a hands-on check.
# Denshi's interface only talks to port 43211, so your own Denshi must be quit first.
#   pwsh -File tools\denshi-check.ps1          start the check
#   pwsh -File tools\denshi-check.ps1 -Done    stop it and put the test server back on 43311
param([switch]$Done)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$data = "$root\.test-data"
$profileDir = "$data\denshi-profile"
$app = "C:\Program Files\Seanime Denshi"

function Stop-TestServer {
    # Only servers running on the test data folder are ever stopped.
    Get-CimInstance Win32_Process -Filter "Name='seanime-server-windows.exe'" |
        Where-Object { $_.CommandLine -and $_.CommandLine.Contains($data) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Confirm:$false }
}

if ($Done) {
    Get-CimInstance Win32_Process -Filter "Name='Seanime Denshi.exe'" |
        Where-Object { $_.CommandLine -and $_.CommandLine.Contains($profileDir) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Confirm:$false -ErrorAction SilentlyContinue }
    Stop-TestServer
    & "$root\restart-test-seanime.ps1"
    "Done. You can open your own Seanime Denshi again."
    return
}

Stop-TestServer
Start-Sleep 1
if (Get-NetTCPConnection -LocalPort 43211 -State Listen -ErrorAction SilentlyContinue) {
    & "$root\restart-test-seanime.ps1"
    throw "Port 43211 is in use. Quit your own Seanime Denshi (tray icon, Quit), then run this again."
}
$null = Start-Process "$app\resources\binaries\seanime-server-windows.exe" -WindowStyle Hidden `
    -ArgumentList '--datadir', "`"$data`"", '--port', '43211', '--host', '127.0.0.1', '-desktop-sidecar', 'true' `
    -RedirectStandardOutput "$root\.test-data-server.log" -RedirectStandardError "$root\.test-data-server.err.log"
$user = $null
for ($i = 0; $i -lt 30 -and -not $user; $i++) {
    Start-Sleep 1
    try { $user = (Invoke-RestMethod http://127.0.0.1:43211/api/v1/status -TimeoutSec 3).data.user.viewer.name } catch {}
}
if ($user -ne 'dronebat') {
    Stop-TestServer
    throw "The test server did not come up as dronebat (got '$user'). Nothing was opened."
}
# -no-binary: Denshi starts no server of its own. Its own profile folder keeps your settings apart.
Start-Process "$app\Seanime Denshi.exe" -ArgumentList '-no-binary', "--user-data-dir=`"$profileDir`""
"Denshi is opening on the test account ($user). When you're finished: pwsh -File tools\denshi-check.ps1 -Done"

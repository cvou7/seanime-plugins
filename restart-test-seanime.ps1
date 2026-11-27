$root="E:\Softwares\seanime-plugins"
Get-CimInstance Win32_Process -Filter "Name='seanime-server-windows.exe'" | Where-Object CommandLine -match '43311' | ForEach-Object { Stop-Process -Id $_.ProcessId -Confirm:$false }
Start-Sleep 1
$null = Start-Process "C:\Program Files\Seanime Denshi\resources\binaries\seanime-server-windows.exe" -ArgumentList '--datadir',"$root\.test-data",'--port','43311','--host','127.0.0.1' -WindowStyle Hidden -RedirectStandardOutput "$root\.test-data-server.log" -RedirectStandardError "$root\.test-data-server.err.log"
for($i=0;$i -lt 30;$i++){ Start-Sleep 1; try { $r=Invoke-RestMethod http://127.0.0.1:43311/api/v1/status -TimeoutSec 3; break } catch {} }
"test Seanime restarted, user=$($r.data.user.viewer.name)"

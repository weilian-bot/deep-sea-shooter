param([string]$Query = "?auto=1&still=1", [string]$Out = "shot_new.png", [int]$Budget = 9000, [string]$Page = "play.html", [string]$Size = "960,540")
$dir = "D:\workbuddy\强化学习-vscode\deep-sea-shooter"
Set-Location $dir
$base = ([System.Uri]((Join-Path $dir $Page))).AbsoluteUri
$shot = Join-Path $dir $Out
if (Test-Path $shot) { Remove-Item $shot -Force }
$ud = Join-Path $env:TEMP ("edge_" + [guid]::NewGuid().ToString("N").Substring(0, 8))
$url = "$base$Query"
# 用数组传参：URL 里带 ?a=b 这类内容时，拼成一整条字符串会被 Start-Process 拆开
$arg = @(
  "--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
  "--user-data-dir=$ud", "--window-size=$Size", "--virtual-time-budget=$Budget",
  "--screenshot=$shot", $url
)
$p = Start-Process -FilePath "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" -ArgumentList $arg -PassThru -NoNewWindow
$p | Wait-Process -Timeout 45 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 400
Get-CimInstance Win32_Process -Filter "name='msedge.exe'" |
  Where-Object { $_.CommandLine -like "*$ud*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
if (Test-Path $shot) { "OK $Out $((Get-Item $shot).Length) bytes" } else { "FAIL $Out" }

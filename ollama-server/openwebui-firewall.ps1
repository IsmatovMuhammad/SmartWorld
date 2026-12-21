Start-Transcript -Path "$PSScriptRoot\openwebui-log.txt" -Force | Out-Null
# Open WebUI: порт 3080 только для домашней сети и Tailscale. Запускать от имени администратора.
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
    Write-Host ""
    Write-Host "НЕТ ПРАВ АДМИНИСТРАТОРА." -ForegroundColor Red
    Write-Host "Закройте окно. Нажмите на файл openwebui-firewall.cmd ПРАВОЙ кнопкой -> 'Запуск от имени администратора' -> 'Да'."
    Read-Host "Нажмите Enter"
    exit 1
}

Write-Host "1) Отключаю правило com.docker.backend.exe, которое открывало все порты Docker в публичных сетях..."
Disable-NetFirewallRule -DisplayName "com.docker.backend.exe" -ErrorAction SilentlyContinue

Write-Host "2) Создаю правило: порт 3080, только частная сеть, только домашние адреса и Tailscale..."
Remove-NetFirewallRule -DisplayName "Open WebUI 3080 (LAN + Tailscale)" -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "Open WebUI 3080 (LAN + Tailscale)" -Direction Inbound -Protocol TCP -LocalPort 3080 -Action Allow -Profile Private -RemoteAddress 10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,100.64.0.0/10 | Out-Null

Write-Host ""
Write-Host "ГОТОВО." -ForegroundColor Green
Read-Host "Нажмите Enter, чтобы закрыть"

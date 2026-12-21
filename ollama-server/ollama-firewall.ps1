# Ollama: открыть порт 11434 только для домашней сети и Tailscale. Запускать от имени администратора.
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
    Write-Host ""
    Write-Host "НЕТ ПРАВ АДМИНИСТРАТОРА." -ForegroundColor Red
    Write-Host "Закройте окно. Нажмите на файл ollama-firewall.cmd ПРАВОЙ кнопкой -> 'Запуск от имени администратора' -> 'Да'."
    Read-Host "Нажмите Enter"
    exit 1
}

Write-Host "1) Отключаю старое правило ollama.exe для публичных сетей..."
Disable-NetFirewallRule -DisplayName "ollama.exe" -ErrorAction SilentlyContinue

Write-Host "2) Создаю правило: порт 11434, только частная сеть, только домашние адреса и Tailscale..."
Remove-NetFirewallRule -DisplayName "Ollama 11434 (LAN + Tailscale)" -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "Ollama 11434 (LAN + Tailscale)" -Direction Inbound -Protocol TCP -LocalPort 11434 -Action Allow -Profile Private -RemoteAddress 10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,100.64.0.0/10 | Out-Null

$net = (Get-NetConnectionProfile | Select-Object -First 1).Name
Write-Host ""
$answer = Read-Host "3) Сеть '$net' - это ваша ДОМАШНЯЯ сеть? Сделать её частной? (y = да / n = нет)"
if ($answer -match '^[yYдД]') {
    Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private
    Write-Host "   Сеть сделана частной."
} else {
    Write-Host "   Сеть не трогаю."
}

Write-Host ""
Write-Host "ГОТОВО." -ForegroundColor Green
Read-Host "Нажмите Enter, чтобы закрыть"

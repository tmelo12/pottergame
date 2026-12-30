@echo off
chcp 65001 >nul
title Duelo em Umbravale no Docker
cd /d "%~dp0"

docker info >nul 2>nul
if errorlevel 1 (
  echo O Docker não está respondendo. Instale ou abra o Docker Desktop, espere ele ficar pronto e tente de novo.
  pause
  exit /b 1
)

if not defined PORT set PORT=7777
rem O Docker e outro programa conseguem abrir a mesma porta, e os jogadores cairiam em salas diferentes.
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort %PORT% -ErrorAction SilentlyContinue | Where-Object { (Get-Process -Id $_.OwningProcess).ProcessName -notmatch 'docker|wslrelay' }) { exit 1 }"
if errorlevel 1 (
  echo A porta %PORT% já está em uso. Se o jogo estiver aberto em outra janela, feche-a e tente de novo.
  pause
  exit /b 1
)

rem O container não enxerga a rede deste computador, então o endereço do código QR é descoberto aqui.
if not defined ENDERECO for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notmatch 'vEthernet|WSL|Docker|Virtual|VMware|VPN|TAP|Tun' } | ForEach-Object { $_.IPv4Address.IPAddress } | Sort-Object { $_ -notlike '192.168.*' } | Select-Object -First 1"`) do set ENDERECO=http://%%i:%PORT%

docker compose up -d --build --wait
if errorlevel 1 (
  echo O jogo não subiu. O motivo está na mensagem acima.
  pause
  exit /b 1
)

echo.
echo O jogo está no ar.
echo   Neste computador: http://localhost:%PORT%
if defined ENDERECO echo   Na mesma rede:    %ENDERECO%
echo.
echo Pode fechar esta janela, porque o jogo continua.
echo Para desligar, pare o container duelo-em-umbravale no Docker Desktop.
start "" http://localhost:%PORT%
pause

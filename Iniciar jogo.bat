@echo off
chcp 65001 >nul
title Duelo em Umbravale
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo O jogo precisa do Node.js, que não está instalado neste computador.
  echo Baixe a versão LTS em https://nodejs.org, instale e abra este arquivo de novo.
  pause
  exit /b 1
)

if not exist "node_modules\ws\package.json" (
  echo Preparando o jogo pela primeira vez. É preciso ter internet.
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo Não deu para baixar o que falta. Confira a internet e abra este arquivo de novo.
    pause
    exit /b 1
  )
)

if not defined PORT set PORT=7777
rem Abre o navegador depois que o servidor teve tempo de subir.
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:%PORT%"
node server.js
pause

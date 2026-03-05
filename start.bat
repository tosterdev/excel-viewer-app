@echo off
REM Простой скрипт для запуска сервера на Windows

REM Установка порта (по умолчанию 3000)
if "%PORT%"=="" set PORT=3000

echo 🚀 Запуск сервера на порту %PORT%...
node server.js

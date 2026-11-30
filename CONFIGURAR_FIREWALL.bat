@echo off
setlocal
cd /d "%~dp0"
echo Solo para una red domestica de confianza configurada como Privada.
echo Usa clic derecho - Ejecutar como administrador sobre este archivo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0configurar_firewall.ps1"
pause
endlocal

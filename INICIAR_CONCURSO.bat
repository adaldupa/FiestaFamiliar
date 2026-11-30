@echo off
setlocal
cd /d "%~dp0"
title La Gran Noche de Retos - servidor local
if not exist "preparar_windows.py" goto incompleto
if not exist "servidor_local.py" goto incompleto
py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" >nul 2>&1
if not errorlevel 1 (
  py -3 preparar_windows.py
  goto terminado
)
python -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" >nul 2>&1
if not errorlevel 1 (
  python preparar_windows.py
  goto terminado
)
echo ERROR: Se necesita Python 3.10 o posterior.
echo Instala Python 3 desde https://www.python.org/downloads/windows/
echo Durante la instalacion habilita el lanzador py o Add Python to PATH.
echo Despues vuelve a abrir este archivo. No se necesita Node.js ni npm.
goto terminado
:incompleto
echo ERROR: Extrae TODO el ZIP antes de ejecutar este archivo.
echo Deben estar juntos INICIAR_CONCURSO.bat, preparar_windows.py y servidor_local.py.
:terminado
echo.
echo La ventana puede cerrarse. Para continuar la partida vuelve a iniciar desde la misma carpeta.
pause
endlocal

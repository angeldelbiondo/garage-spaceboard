@echo off
title Demo Garage Spaceboard
cd /d "%~dp0"
echo Abriendo la demo guiada de Garage Spaceboard... (cierra la ventana de la app para terminar)
node demo.cjs
if errorlevel 1 pause

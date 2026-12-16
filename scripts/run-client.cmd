@echo off
rem Launch the client normally (built interface, optional log file).
rem Usage: run-client.cmd [log-file]
set "EXE=%~dp0..\build-msvc\Release\HotKeyHub.exe"
if not "%~1"=="" set "HOTKEYHUB_DEV_LOG=%~1"
start "" "%EXE%"

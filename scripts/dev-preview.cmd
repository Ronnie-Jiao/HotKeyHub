@echo off
rem Launch the client as a live preview against an interface directory.
rem Usage: dev-preview.cmd [client-dir] [log-file]
set "CLIENT_DIR=%~1"
if "%CLIENT_DIR%"=="" set "CLIENT_DIR=%~dp0..\prototype\client"
set "HOTKEYHUB_CLIENT_DIR=%CLIENT_DIR%"
if not "%~2"=="" set "HOTKEYHUB_DEV_LOG=%~2"
set "EXE=%~dp0..\build-msvc\Release\HotKeyHub.exe"
echo Interface directory: %HOTKEYHUB_CLIENT_DIR%
if defined HOTKEYHUB_DEV_LOG echo Log file: %HOTKEYHUB_DEV_LOG%
start "" "%EXE%"

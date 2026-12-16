@echo off
rem Runs Shred on this computer and opens it in your browser.
title Shred
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
start "" http://localhost:5175
node scripts\serve.mjs

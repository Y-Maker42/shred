@echo off
rem Puts Shred online (free, with GitHub Pages) so you can open it on your phone and install it.
rem Run it again any time to upload changes to the app. Your workout data stays on your phone.
title Put Shred on my phone
setlocal
cd /d "%~dp0"
set "PATH=C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;%PATH%"
if "%SHRED_REPO%"=="" set "SHRED_REPO=shred"

gh auth status >nul 2>&1
if errorlevel 1 (
  echo Your browser will open - sign in to GitHub and enter the code shown below.
  gh auth login --web --hostname github.com --git-protocol https
)

for /f "delims=" %%u in ('gh api user --jq .login 2^>nul') do set "GHUSER=%%u"
if "%GHUSER%"=="" ( echo Not signed in to GitHub. & pause & exit /b 1 )

rem First time only: create the public repo (GitHub Pages is free for public repos).
gh repo view %GHUSER%/%SHRED_REPO% >nul 2>&1 || gh repo create %SHRED_REPO% --public --description "Shred - workout plan" || ( pause & exit /b 1 )

if not exist ".git" git init -q -b main
git config user.name "%GHUSER%"
git config user.email "%GHUSER%@users.noreply.github.com"
git remote remove origin >nul 2>&1
git remote add origin https://github.com/%GHUSER%/%SHRED_REPO%.git
gh auth setup-git >nul 2>&1
git add -A
git commit -q -m "Update Shred" >nul 2>&1
git push -u origin main || ( pause & exit /b 1 )

rem First time only: turn on GitHub Pages from the main branch.
gh api repos/%GHUSER%/%SHRED_REPO%/pages >nul 2>&1 || gh api -X POST repos/%GHUSER%/%SHRED_REPO%/pages -f "source[branch]=main" -f "source[path]=/" >nul

echo.
echo Shred will be at: https://%GHUSER%.github.io/%SHRED_REPO%/
echo (give it 1-2 minutes the first time)
echo.
echo On your phone, open that link, then:
echo   iPhone  - Safari: Share button, then "Add to Home Screen"
echo   Android - Chrome: menu, then "Install app" / "Add to Home screen"
pause

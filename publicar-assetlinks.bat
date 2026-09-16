@echo off
chcp 65001 >nul 2>&1
title Malvinas - Publicar assetlinks en Avrindet.github.io
cd /d "%~dp0"

echo.
echo  ========================================
echo   Publicar assetlinks (barra Chrome)
echo  ========================================
echo.
echo  Este script sube la carpeta github-io-root
echo  al repo Avrindet.github.io
echo.
echo  ANTES el repo debe existir en GitHub:
echo   https://github.com/new
echo   Nombre exacto: Avrindet.github.io
echo   Publico, sin README
echo.
pause

set "ROOT=%~dp0github-io-root"
set "TMP=%TEMP%\avrindet-github-io"
set "REPO=https://github.com/Avrindet/Avrindet.github.io.git"

if not exist "%ROOT%\.well-known\assetlinks.json" (
  echo  No se encuentra github-io-root\.well-known\assetlinks.json
  pause
  exit /b 1
)

set "GIT_AUTHOR_NAME=Avrindet"
set "GIT_AUTHOR_EMAIL=Avrindet@users.noreply.github.com"
set "GIT_COMMITTER_NAME=Avrindet"
set "GIT_COMMITTER_EMAIL=Avrindet@users.noreply.github.com"

if exist "%TMP%\.git" (
  cd /d "%TMP%"
  git fetch origin
  git reset --hard origin/main 2>nul
  if errorlevel 1 git checkout -B main
) else (
  if exist "%TMP%" rmdir /s /q "%TMP%"
  git clone "%REPO%" "%TMP%"
  if errorlevel 1 (
    echo.
    echo  No se pudo clonar el repo. Crealo primero en GitHub.
    goto :fail
  )
  cd /d "%TMP%"
)

xcopy "%ROOT%\.well-known" "%TMP%\.well-known\" /E /I /Y >nul
copy /Y "%ROOT%\README.md" "%TMP%\README.md" >nul
copy /Y "%ROOT%\.nojekyll" "%TMP%\.nojekyll" >nul

git add -A
git status

git diff --cached --quiet
if not errorlevel 1 (
  echo.
  echo  Sin cambios: el repo ya esta actualizado.
  goto :ok
)

git commit -m "Actualizar asset links para app Malvinas (TWA)"
if errorlevel 1 (
  echo.
  echo  Fallo el commit.
  goto :fail
)

git push origin main
if errorlevel 1 (
  echo.
  echo  Fallo el push. Posibles causas:
  echo   - No estas autenticado en GitHub
  echo   - El repo Avrindet.github.io no existe
  echo.
  pause
  exit /b 1
)

:ok
echo.
echo  Listo. En 1-2 minutos verifica:
echo  https://avrindet.github.io/.well-known/assetlinks.json
echo.
echo  En GitHub Pages del repo:
echo  Settings - Pages - Source: Deploy from branch - main - / (root)
echo.
echo  En el celular: desinstala Malvinas e instala de nuevo el APK.
echo.
pause
exit /b 0

:fail
echo.
echo  Error. Revisa el mensaje de arriba.
pause
exit /b 1

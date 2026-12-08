@echo off
setlocal enabledelayedexpansion
title Ranaraghini - Safety Application Launcher

:: Set D: Drive environment paths strictly
set "DOTNET_ROOT=D:\dotnet"
set "PATH=D:\dotnet;%PATH%"
set "NUGET_PACKAGES=D:\nuget\packages"
set "ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk"
set "PATH=%LOCALAPPDATA%\Android\Sdk\platform-tools;%LOCALAPPDATA%\Android\Sdk\emulator;%PATH%"

cd /d "%~dp0"

echo ========================================================
echo          RANARAGHINI - SAFETY APPLICATION
echo ========================================================
echo.

:: Check .NET installation on D: drive
if not exist "D:\dotnet\dotnet.exe" (
    echo [ERROR] .NET 9 SDK not found at D:\dotnet\dotnet.exe.
    pause
    exit /b 1
)

:: Terminate any lingering instance to release binary locks
taskkill /f /im Ranaraghini.exe >nul 2>&1

echo [1] Run Windows Desktop App (Default)
echo [2] Run on Android Emulator (Pixel 7 AVD)
echo [3] Clean and Rebuild Project
echo.
set /p choice="Enter choice [1-3] (Press Enter for 1): "

if "%choice%"=="" set choice=1
if "%choice%"=="1" goto windows_run
if "%choice%"=="2" goto android_run
if "%choice%"=="3" goto clean_rebuild

:windows_run
echo.
echo Launching Windows Desktop app...
dotnet run --framework net9.0-windows10.0.19041.0 -p:TargetFrameworks=net9.0-windows10.0.19041.0
if errorlevel 1 (
    echo.
    echo [ERROR] App exited with an error.
    pause
)
exit /b 0

:android_run
echo.
echo Checking connected devices / emulators...
adb devices
echo.
echo Deploying to Android device/emulator...
dotnet run -f net9.0-android
if errorlevel 1 (
    echo.
    echo [TIP] Start your Android Studio emulator first, then re-run.
    pause
)
exit /b 0

:clean_rebuild
echo.
echo Cleaning bin and obj folders...
rd /s /q "bin" 2>nul
rd /s /q "obj" 2>nul
echo Recompiling clean...
dotnet build -p:TargetFrameworks=net9.0-windows10.0.19041.0
echo Done!
pause
exit /b 0

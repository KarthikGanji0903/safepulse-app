@echo off
:: Self-elevate script to Administrator if not already elevated
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Requesting Administrator privileges to add custom domain...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

:: Check if safepulse already exists in hosts
findstr /i "safepulse" C:\Windows\System32\drivers\etc\hosts >nul
if %errorLevel% equ 0 (
    echo "safepulse" is already mapped in your Windows hosts file!
) else (
    echo 127.0.0.1 safepulse >> C:\Windows\System32\drivers\etc\hosts
    echo Successfully added "127.0.0.1 safepulse" to C:\Windows\System32\drivers\etc\hosts!
)

ipconfig /flushdns >nul
echo.
echo ========================================================
echo SUCCESS! You can now open:
echo http://safepulse:3000/dashboard
echo ========================================================
pause

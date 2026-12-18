@echo off
setlocal
cd /d "%~dp0.."
echo === Central ultra-fast deploy (Owner) ===
echo Target: mieraf-ksa.com only. Flowers skipped.
echo.
call npm run deploy:fast:central
if errorlevel 1 goto fail
call node scripts/deploy-api-hotfiles.js --target=central
if errorlevel 1 goto fail
call node scripts/deploy-laravel-hotfiles.js --target=central
if errorlevel 1 goto fail
echo.
echo DONE. Chat mein likho: ho gaya
pause
exit /b 0
:fail
echo.
echo DEPLOY FAILED - error above. Chat mein screenshot / error paste karo.
pause
exit /b 1
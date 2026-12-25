@echo off
setlocal
cd /d "%~dp0"
title Yule TV
if not defined YULE_LAN_IP set "YULE_LAN_IP=127.0.0.1"
set "URL=http://%YULE_LAN_IP%:1225/"
if "%~1"=="wait" (
  set "OPENAI_API_KEY="
  node -e "for(let i=0;i<20;i++){try{const r=await fetch(process.env.URL+'status',{signal:AbortSignal.timeout(500)}); if((await r.json()).channel==='Yule TV')process.exit(0)}catch{} await new Promise(r=>setTimeout(r,250))}process.exit(1)" --input-type=module
  if errorlevel 1 exit /b
  goto open
)
node -e "fetch(process.env.URL+'status',{signal:AbortSignal.timeout(1200)}).then(r=>r.json()).then(s=>process.exit(s.channel==='Yule TV'?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  call :open
  exit /b
)
echo Keep this window open while you use Yule TV.
echo Phones and computers on the home network can open %URL%
echo Press Ctrl+C to shut down the server.
start "" /b "%ComSpec%" /d /c ""%~f0" wait"
node server.mjs
if errorlevel 1 pause
exit /b

:open
set "OPENAI_API_KEY="
for %%C in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe") do (
  if exist "%%~C" (
    start "" "%%~C" "%URL%"
    exit /b
  )
)
start "" "%URL%"
exit /b

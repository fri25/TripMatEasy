@echo off
chcp 65001 >nul
title Tripizi - demo
rem Presentation en local : double-cliquer sur ce fichier. Voir docs\demo.md
rem Aucun vrai SMS, WhatsApp ni paiement : tout est simule et s'affiche dans la fenetre "Messages".
set SMS_DRIVER=log
set WHATSAPP_DRIVER=log
set PAYMENT_GATEWAY=fake
set APP_ENV=local

netstat -ano | findstr /r /c:":8000 .*LISTENING" /c:":3000 .*LISTENING" >nul
if not errorlevel 1 (
  echo Le port 3000 ou 8000 est deja utilise : fermez les fenetres Tripizi ouvertes, puis relancez.
  pause
  exit /b 1
)

if not exist "%~dp0frontend\.next\BUILD_ID" (
  echo Premiere fois : construction du site, une a deux minutes...
  pushd "%~dp0frontend"
  call npm run build
  popd
)

start "Tripizi API" /min /d "%~dp0backend\public" php -d opcache.enable=1 -d opcache.enable_cli=1 -S 127.0.0.1:8000 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
start "Tripizi File" /min /d "%~dp0backend" php artisan queue:work --queue=webhooks,payouts,default --sleep=1
start "Tripizi Site" /min /d "%~dp0frontend" node node_modules/next/dist/bin/next start -p 3000
start "Tripizi Messages" /d "%~dp0backend" php artisan tripizi:demo-live

echo Demarrage...
for /l %%i in (1,1,40) do (
  curl -s -f -o nul -m 3 http://127.0.0.1:8000/api/v1/cities && curl -s -f -o nul -m 5 http://localhost:3000/ && goto pret
  ping -n 2 127.0.0.1 >nul
)
echo Le site ne repond pas : regardez les fenetres "Tripizi API" et "Tripizi Site".
pause
exit /b 1

:pret
if not defined TRIPIZI_SANS_NAVIGATEUR start "" http://localhost:3000
echo Pret : http://localhost:3000
echo Les codes de connexion et les messages WhatsApp s'affichent dans la fenetre "Tripizi Messages".
echo Pour arreter : fermez les quatre fenetres Tripizi.
if not defined TRIPIZI_SANS_NAVIGATEUR pause

@echo off
cd /d "%~dp0"
start "" "%~dp0LOCAL-ADMIN.html"
start "" "http://localhost:3011/admin?store=souq-default&tab=dashboard"
start "" "http://localhost:3011/admin?store=flowers&tab=dashboard"
start "" "http://localhost:3011/admin?store=coffee&tab=dashboard"
start "" "http://localhost:3011/admin?store=bleco&tab=dashboard"
start "" "http://localhost:3011/master/login"

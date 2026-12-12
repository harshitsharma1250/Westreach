@echo off
rem Short launcher: sets up if needed, then starts the Epoch backend and frontend.
rem Usage:  run        (or double-click this file)
rem         run -NoBrowser
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run.ps1" %*

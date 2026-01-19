@echo off
echo ========================================
echo 正在查看 SubtitleComposeView 日志...
echo 按 Ctrl+C 停止
echo ========================================
echo.
adb logcat -s SubtitleComposeView:* AndroidRuntime:E *:F

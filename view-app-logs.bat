@echo off
echo ========================================
echo 正在查看应用日志（包括所有错误）...
echo 按 Ctrl+C 停止
echo ========================================
echo.
echo 正在清空旧日志...
adb logcat -c
echo 开始监听新日志...
echo.
adb logcat *:E *:W SubtitleComposeView:D Media3PlayerView:D

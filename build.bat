@echo off
REM Windows批处理文件用于构建Claude模型切换器

echo 正在构建Claude模型切换器...

REM 检查是否安装了Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误: Node.js 未安装，请先安装Node.js
    pause
    exit /b 1
)

REM 检查是否安装了npm
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误: npm 未安装，请先安装Node.js
    pause
    exit /b 1
)

echo 检测到Node.js和npm
echo 开始构建项目...

REM 清理之前的构建缓存
if exist node_modules rmdir /s /q node_modules
if exist dist rmdir /s /q dist

REM 重新安装依赖
npm install

echo 构建完成！
echo 要运行应用，请双击start.bat
echo.
echo 要尝试构建Windows安装程序，请运行：npm run build
pause
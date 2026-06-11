@echo off
REM Windows批处理文件用于启动Claude模型切换器

echo 正在启动Claude模型切换器...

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
echo 正在安装依赖...

REM 安装依赖
npm install

echo 启动Claude模型切换器...
npm start

pause
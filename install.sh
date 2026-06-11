#!/bin/bash
# Windows环境下的安装脚本

echo "开始安装Claude模型切换器..."

# 检查是否安装了Node.js
if ! command -v node &> /dev/null
then
    echo "错误: Node.js 未安装，请先安装Node.js"
    exit 1
fi

# 检查是否安装了npm
if ! command -v npm &> /dev/null
then
    echo "错误: npm 未安装，请先安装Node.js"
    exit 1
fi

echo "Node.js 版本: $(node --version)"
echo "npm 版本: $(npm --version)"

# 安装依赖
echo "正在安装依赖..."
npm install

# 构建Windows应用
echo "正在构建Windows应用..."
npm run build

echo "安装完成！"
echo "要运行应用，请执行: npm start"
echo "要重新构建，请执行: npm run build"
# 串口和 TCP 通信工具

这是一个基于 Tauri + React 的桌面应用，支持串口通信和 TCP Socket 通信。

## 功能特性

- ✅ 串口通信
  - 自动检测可用串口
  - 支持多种波特率（9600, 19200, 38400, 57600, 115200）
  - 实时接收串口数据
  
- ✅ TCP Socket 通信
  - 支持 TCP 客户端连接
  - 自定义主机地址和端口
  - 实时接收 TCP 数据

- ✅ 数据收发
  - 实时显示接收到的数据
  - 支持文本和十六进制发送模式
  - 快捷键发送（Ctrl+Enter）
  - 清空接收区和发送区

## 界面布局

```
┌─────────────┬──────────────────┐
│             │   接收区         │
│  配置面板   ├──────────────────┤
│             │   发送区         │
└─────────────┴──────────────────┘
```

- **左侧**：连接配置（串口/TCP 选择、参数设置、连接/断开按钮）
- **右侧上方**：接收区（显示接收到的数据）
- **右侧下方**：发送区（输入要发送的数据）

## 前置要求

在运行此项目之前，需要安装以下工具：

### 1. Node.js
下载并安装 Node.js（推荐 LTS 版本）：
https://nodejs.org/

### 2. Rust
安装 Rust 工具链：
https://www.rust-lang.org/tools/install

Windows 用户可以下载 rustup-init.exe 并运行。

### 3. Tauri 前置依赖

#### Windows
需要安装 Microsoft Visual Studio C++ 构建工具：
https://visualstudio.microsoft.com/visual-cpp-build-tools/

或者安装完整的 Visual Studio（包含 C++ 桌面开发工作负载）。

## 安装依赖

```bash
# 安装前端依赖
npm install

# Rust 依赖会在首次构建时自动下载
```

## 开发模式运行

```bash
npm run tauri dev
```

这将启动开发服务器并打开应用窗口。支持热重载。

## 构建生产版本

```bash
npm run tauri build
```

构建完成后，可执行文件位于 `src-tauri/target/release/` 目录。

## 使用说明

### 串口通信

1. 在左侧配置面板选择"串口"
2. 从下拉列表选择串口（点击"刷新"按钮更新列表）
3. 选择波特率
4. 点击"连接"按钮
5. 在发送区输入数据，点击"发送"或按 Ctrl+Enter

### TCP 通信

1. 在左侧配置面板选择"TCP"
2. 输入目标主机地址（如 127.0.0.1）
3. 输入端口号（如 8080）
4. 点击"连接"按钮
5. 在发送区输入数据，点击"发送"或按 Ctrl+Enter

### 十六进制模式

勾选发送区的"十六进制"选项，可以发送十六进制数据。
例如：输入 `48656C6C6F` 将发送 "Hello"。

## 技术栈

- **前端**：React + TypeScript + Vite
- **后端**：Rust + Tauri
- **串口通信**：serialport crate
- **网络通信**：tokio + TcpStream

## 项目结构

```
serial-tcp-app/
├── src/                    # React 前端代码
│   ├── components/         # React 组件
│   │   ├── ConfigPanel.tsx # 配置面板
│   │   ├── ReceiveArea.tsx # 接收区
│   │   └── SendArea.tsx    # 发送区
│   ├── App.tsx            # 主应用组件
│   └── main.tsx           # 入口文件
├── src-tauri/             # Rust 后端代码
│   ├── src/
│   │   ├── lib.rs         # 主要逻辑（串口/TCP 通信）
│   │   └── main.rs        # 入口
│   └── Cargo.toml         # Rust 依赖配置
├── package.json           # Node.js 依赖配置
└── README.md             # 本文件
```

## 常见问题

### Q: 找不到串口设备
A: 确保串口设备已正确连接，并且没有被其他程序占用。在 Windows 上可以在设备管理器中查看。

### Q: TCP 连接失败
A: 检查目标主机和端口是否正确，防火墙是否允许连接。

### Q: 编译失败
A: 确保已安装所有前置依赖（Node.js、Rust、Visual Studio C++ 构建工具）。

## 许可证

MIT

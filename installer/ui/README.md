# HotKeyHub 安装与卸载 UI

安装向导与卸载向导的全部页面源码。页面由原生宿主（`installer/host/Program.cs`）用 WebView2 载入，安装、卸载、路径选择、快捷方式、注册表和进度都是真实操作。

## 运行方式

- **正式安装包**：运行 `build-msvc/setup/热键管家-HotKeyHub-<版本>-setup.exe`。
- **开发调试**：编译 `installer/host` 后运行
  ```
  HotKeyHub-setup-dev.exe --ui installer\ui --payload build-msvc\payload --devtools
  ```
  `--devtools` 会开放 `http://127.0.0.1:9333` 供 `installer/dev/cdp.js` 截图和驱动。
- **纯浏览器预览**：直接打开 `install.html` / `uninstall.html`。没有 WebView2 桥时会进入模拟模式，只用于查看界面，不会改动系统。
  - `?running=1` 查看“程序正在运行”状态，`?fail=1` 查看失败页。

## 与宿主的桥接

`app.js` 通过 `chrome.webview.postMessage({id, cmd, args})` 调用宿主，宿主以同样的 `id` 返回 `{ok, data, error}`；进度和结果由宿主主动推送事件：

- 命令：`ready`、`validate`、`browse`、`install.start`、`install.cancel`、`uninstall.start`、`app.closeRunning`、`app.launch`、`shell.open`、`shell.url`、`window.drag`、`window.minimize`、`window.maximize`、`install.finish`、`uninstall.finish`
- 事件：`progress`、`install.done`、`install.failed`、`uninstall.done`、`uninstall.failed`、`window.state`

页面里的版本号、安装路径、所需/可用空间、已安装状态和运行状态都来自 `ready`，不写死。

## 文件

- `install.html` / `uninstall.html`：两个入口，只有骨架，内容由 `app.js` 渲染。
- `theme.css`：共用样式，窗口透明、圆角卡片、900/680px 断点。
- `art.js`：SVG Logo、插画和图标。
- `app.js`：页面渲染、桥接调用、进度、错误、取消、窗口拖动与缩放。

## 打包

```
installer\build-native-setup.ps1 -Version 1.0.0
```

脚本会先编译独立卸载器 `uninstall.exe`（内嵌 UI 与 WebView2 运行库），再把 payload 压成 `payload.zip`，最后生成单文件安装包：

- `build-msvc/setup/热键管家-HotKeyHub-<版本>-setup.exe`
- `build-msvc/setup/热键管家-HotKeyHub-<版本>-uninstall.exe`

安装包和卸载器都依赖系统里的 Microsoft Edge WebView2 运行时（Win10 1803 以后通常已内置，Win11 自带）。缺失时宿主会弹窗给出下载地址。

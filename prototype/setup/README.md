# HotKeyHub 安装 / 卸载交互原型

这里保存 HotKeyHub 当前确认的安装器与卸载器高保真 Web 交互原型源码，作为 Windows 客户端 / 打包器实现时的 UI 与流程参考。

## 文件

- `installer.html` / `installer.css` / `installer.js`：安装向导
- `uninstaller.html` / `uninstaller.css` / `uninstaller.js`：卸载向导
- `theme.css`：HotKeyHub 共用视觉 Token
- `logo.svg`：原型使用的 HotKeyHub Logo

## 预览

直接通过静态 HTTP Server 打开本目录即可。HTML 使用 Alpine.js CDN，因此预览时需要网络连接。

Hatchable 在线原型：

- 安装：https://hotkeyhub.hatchable.site/installer
- 卸载：https://hotkeyhub.hatchable.site/uninstaller

## 定位

这些文件是 **交互与视觉参考原型**，不属于 Qt/C++ 的正式安装器实现，也不会参与当前 `CMakeLists.txt` 编译。

正式 Windows 安装 / 卸载逻辑落地时，应以这里确认的窗口尺寸、品牌侧栏、步骤流程、状态反馈和文案为实现基线。

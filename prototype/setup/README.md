# HotKeyHub 安装 / 卸载向导原型

两个可独立打开的 HTML 原型页面，用于预览安装与卸载流程。正式安装程序使用 [`installer/ui`](../../installer/ui) 与 `installer/host` 的 WebView2 原生宿主，不再使用 Windows 原生向导；本目录仅保留历史原型。

## 文件

- `installer.html` / `installer.js` / `installer.css`：安装向导
- `art/`：安装页使用的品牌标志、插画和波纹，来自 2026-11-23 提供的安装素材包。正式向导使用 `installer/art/` 中同源的位图。
- `uninstaller.html` / `uninstaller.js` / `uninstaller.css`：卸载向导
- `theme.css`：两页共用的设计变量、窗口骨架、按钮、表单、进度与弹窗样式
- `logo.svg`：向导使用的品牌标志

## 预览

在仓库根目录启动静态服务，然后打开对应页面：

```powershell
python -m http.server 4173 --directory prototype
```

- 安装：<http://localhost:4173/setup/installer.html>
- 卸载：<http://localhost:4173/setup/uninstaller.html>

页面依赖 `../client/alpine.min.js` 以及共用图标文件 `../client/icons.js`、`../client/icons.css`，请保持 `prototype/setup` 与 `prototype/client` 的相对位置。

## 流程

安装：欢迎 → 安装设置 → 安装进度 → 完成。设置页可编辑或重置安装目录，并选择是否创建桌面快捷方式。安装过程支持取消确认和失败重试。完成页可以查看所选路径，并选择是否打开客户端网页原型。

卸载：读取安装信息 → 卸载范围与二次确认 → 卸载进度 → 完成。支持读取失败重试、可选删除用户数据、必选风险确认、中断/失败恢复。

## 原型测试参数

- `installer.html?simulate=fail`：首次解压进入失败态，重试后继续完成
- `uninstaller.html?simulate=fail`：卸载首次进行到 30% 时进入失败态，重试后继续完成
- `uninstaller.html?simulate=read-fail`：模拟无法读取安装信息

## 默认选择

卸载时默认**保留用户配置与热键记录**，默认删除日志与缓存，避免误删用户长期积累的热键配置；需要彻底清理时由用户在“用户数据”区域主动勾选。

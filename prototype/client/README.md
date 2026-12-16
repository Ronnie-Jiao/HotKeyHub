# HotKeyHub 客户端窗口交互原型

这是从 Hatchable 项目 **HotKeyHub Interactive Prototype** 导出的主客户端窗口交互原型源码。它描述的是 Windows 客户端窗口本身，不包含窗口外的桌面展示背景。

## 文件
- `index.html`：主界面与各页面结构
- `app.js`：交互逻辑；浏览器打开时保留原型数据，原生客户端启动后完全使用本地桥接返回的数据
- `theme.css`：样式和品牌视觉
- `icons.js`、`icons.css`：客户端和安装、卸载向导共用的本地 SVG 图标。用 `<hk-icon name="scan"></hk-icon>` 引用图形，尺寸和强调色分别由 `--icon-size` 和 `--icon-accent` 控制。图标仅作装饰，纯图标按钮需要提供 `aria-label`。
- `logo.png`：Logo
- `group-qr.png`：关于页「用户交流群」二维码，为企业微信「加入群聊」外层永久活码（396×396 原图四周补 20px 白边后的 436×436 图片）；文件不存在时显示预留占位框
- `alpine.min.js`：随客户端打包的交互运行库

## 本地预览
建议在本目录启动静态 HTTP Server：

```bash
python -m http.server 8080
```

然后访问 `http://localhost:8080/`。

页面使用本地打包的 Alpine.js，不依赖 CDN 才能启动客户端。

> HTTP Server 只是本地查看方式，浏览器不是产品形态。这里是高保真客户端窗口原型，用于复用 UI、布局、状态与交互逻辑；不是 Qt/C++ 客户端的正式实现，也不会真实扫描 Windows 热键。

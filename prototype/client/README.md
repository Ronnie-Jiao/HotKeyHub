# HotKeyHub 客户端窗口交互原型

这是从 Hatchable 项目 **HotKeyHub Interactive Prototype** 导出的主客户端窗口交互原型源码。它描述的是 Windows 客户端窗口本身，不包含窗口外的桌面展示背景。

## 文件
- `index.html`：主界面与各页面结构
- `app.js`：交互逻辑；浏览器打开时保留原型数据，原生客户端启动后完全使用本地桥接返回的数据
- `theme.css`：样式和品牌视觉
- `logo.png`：Logo
- `alpine.min.js`：随客户端打包的交互运行库

## 本地预览
建议在本目录启动静态 HTTP Server：

```bash
python -m http.server 8080
```

然后访问 `http://localhost:8080/`。

页面使用本地打包的 Alpine.js，不依赖 CDN 才能启动客户端。

> HTTP Server 只是本地查看方式，浏览器不是产品形态。这里是高保真客户端窗口原型，用于复用 UI、布局、状态与交互逻辑；不是 Qt/C++ 客户端的正式实现，也不会真实扫描 Windows 热键。

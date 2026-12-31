<a name="top"></a>

<p align="center">
  <img src="prototype/client/logo.png" width="88" alt="HotKeyHub 图标">
</p>

# HotKeyHub · 热键管家

<p align="center">快捷键失灵？先查是否被占用。</p>

<p align="center">
  <a href="https://lumaforge.cn/products/hotkeyhub"><b>下载最新版</b></a>
  ·
  <a href="https://github.com/Ronnie-Jiao/HotKeyHub/issues">问题反馈</a>
  ·
  <a href="#english">English</a>
</p>

HotKeyHub 是一款轻巧的 Windows 热键工具，帮你快速确认某个全局快捷键组合当前是否可用。全局热键是指在任意窗口都能触发的快捷键，比如截图工具的 Ctrl + Shift + A。当同一个组合被多个程序争抢时，按下它可能毫无反应，也可能只唤起其中一个程序。

## 常见场景

- 某个快捷键按下去没有反应，不知道被哪个软件抢先注册了。
- 安装新软件后，原本好用的快捷键突然失效。
- 想给新功能设置快捷键，先确认这个组合是否空闲。
- 排查电脑里的快捷键冲突，不想逐个打开软件检查。

## 主要功能

- **快捷键冲突检测**：输入要检查的组合键，立即查看它当前能否使用。
- **清晰的检测结果**：直接告诉你组合当前是否可用；不可用时，可能是被其他程序占用，也可能是 Windows 保留。
- **本地检测**：检测在本机完成，无需登录，也不会上传快捷键数据。

> 完整的热键列表、占用程序识别和热键释放需要配套驱动，目前尚未包含在公开安装包中。详见下方「当前版本说明」。

## 使用方法

1. 打开 HotKeyHub。
2. 进入「冲突检测」，输入要检查的快捷键组合。
3. 点击检测按钮，等待结果。
4. 结果会显示该组合当前是否可用；若不可用，可能是被其他程序占用，也可能是 Windows 保留。

## 下载与安装

- 官网下载：<https://lumaforge.cn/products/hotkeyhub>
- 系统要求：Windows 10 / 11（x64）
- 按当前用户安装，不需要管理员权限。

安装包尚未进行代码签名，首次运行时 Windows 可能提示「未知发布者」。点击「更多信息 → 仍要运行」即可继续。

## 当前版本说明

公开版本为免费版，目前专注于快捷键冲突检测：

- 可以判断常用 Ctrl / Alt / Shift 组合当前能否使用。
- 暂不能识别占用热键的具体程序，也不能释放或修改热键。
- 不覆盖 Win 键组合、程序内部快捷键以及全部特殊按键。
- 完整的热键列表、占用程序识别与释放能力需要配套驱动，尚未包含在公开安装包中。

遇到不支持的组合或有其他使用问题，欢迎在 [Issues](https://github.com/Ronnie-Jiao/HotKeyHub/issues) 中反馈。

## 反馈与交流

- 问题反馈：<https://github.com/Ronnie-Jiao/HotKeyHub/issues>
- 使用帮助：<https://lumaforge.cn/products/hotkeyhub>

## 许可协议

本项目原创代码、界面与相关文档采用 **MIT + No Capture License (MITNC-1.1)** 授权（源码可见许可证，不是 OSI 开源许可证；SPDX：`LicenseRef-MITNC-1.1`），完整条款见 [LICENSE](LICENSE)。该许可证在 MIT 式授权的基础上保留文本与数据挖掘权利，并按行为排除特定 AI 实验室及其关联方：使用公开作品训练通用/基础模型，却限制公众开展合法科研或只向特定对象开放前沿能力，而对内部模型不设同等限制的机构（含代其行事的人员以及相关的爬虫、训练/评估管线和中间服务）；其他个人与组织可自由使用、修改、分发和商用。

第三方组件（如 Qt、Chromium 等）仍遵循各自原有的许可证，详见 [prototype/client/THIRD-PARTY-NOTICES.txt](prototype/client/THIRD-PARTY-NOTICES.txt)。

---

<a name="english"></a>

<p align="right"><a href="#top">简体中文</a> | English</p>

# HotKeyHub

<p align="center"><b>Shortcut not working? Check whether it is already taken.</b></p>

HotKeyHub is a lightweight Windows utility that helps you check whether a global keyboard shortcut is currently available. A global hotkey works in any window — a screenshot tool's Ctrl + Shift + A, for example. When several apps want the same combination, the key may do nothing at all, or only trigger one of them.

## Common situations

- A shortcut does nothing, and you cannot tell which app grabbed it first.
- A shortcut that used to work stops working after you install new software.
- You are assigning a shortcut to a new feature and want to pick an available combination.
- You need to track down shortcut conflicts without opening every app one by one.

## Features

- **Shortcut conflict check**: enter the combination you want to test and see whether it is currently available.
- **Clear results**: tells you whether the combination is available; if not, it may be held by another app or reserved by Windows.
- **Local checks**: detection runs on your computer; no sign-in and no shortcut data is uploaded.

> A full hotkey list, owner detection, and hotkey release require a companion driver that is not included in the public installer yet. See "Current version" below.

## How to use

1. Open HotKeyHub.
2. Go to the **Conflict check** page (冲突检测) and enter the shortcut you want to test.
3. Click the check button and wait for the result.
4. The result tells you whether the combination is currently available. If it is not, another app may be holding it, or Windows may have reserved it.

## Download and install

- Official download: <https://lumaforge.cn/products/hotkeyhub>
- Requirements: Windows 10 / 11 (x64)
- Installs for the current user; administrator rights are not required.

The installer is not code-signed yet, so Windows may show an "Unknown publisher" warning on first launch. Choose **More info → Run anyway** to continue.

## Current version

The public release is a free version focused on shortcut conflict detection. The interface is currently in Simplified Chinese.

- It can check whether common Ctrl / Alt / Shift combinations are currently available.
- It cannot yet identify the app that owns a hotkey, or release or change hotkeys.
- It does not cover Win-key combinations, in-app shortcuts, or every special key.
- A full hotkey list, owner detection, and hotkey release require a companion driver that is not included in the public installer.

If a combination is not supported, or you run into any other problem, please tell us in [Issues](https://github.com/Ronnie-Jiao/HotKeyHub/issues).

## Feedback

- Issues: <https://github.com/Ronnie-Jiao/HotKeyHub/issues>
- Help: <https://lumaforge.cn/products/hotkeyhub>

## License

The original code, interface, and documentation of this project are licensed under the **MIT + No Capture License (MITNC-1.1)**, a source-available license (not an OSI-approved open source license; SPDX: `LicenseRef-MITNC-1.1`). See [LICENSE](LICENSE) for the full terms. It grants MIT-style permissions while reserving text-and-data-mining rights against Excluded Parties: AI labs that train on publicly available works while restricting public research or VIP-gating frontier capabilities, together with their affiliates, personnel acting on their behalf, and associated crawlers, pipelines, and intermediaries.

Third-party components (such as Qt and Chromium) remain under their respective licenses; see [prototype/client/THIRD-PARTY-NOTICES.txt](prototype/client/THIRD-PARTY-NOTICES.txt).

# HotKeyHub AI 上手指南

这页帮助刚接手仓库的 AI 快速建立正确的项目模型。它是导航和当前状态摘要；涉及具体行为时，以当前源码和对应主题 Wiki 为准。

## 一分钟了解项目

HotKeyHub 是一个 Windows 桌面全局热键查看与管理工具。它不是 OpenArk 的通用系统工具集，也不包含进程管理、内存编辑或反 rootkit 等功能。

客户端当前有三条扫描路径，按顺序尝试：

1. `HotKeyHubDrv` 设备协议：这是计划中的正式后端；当前仓库没有对应的正式驱动实现。
2. `OpenArkDrv` 兼容测试驱动：仅供配置过的本机开发验证，不是正式发行组件，依赖 Windows 内部结构。
3. 用户态占用探测：无驱动或扫描失败时，尝试检查 7 组 Ctrl/Alt/Shift 修饰键与 63 个常用按键组合。它只报告组合是否占用，不识别所属进程，也不能释放热键；不覆盖 Win 修饰键组合和所有应用内部快捷键。

冲突检测能力已存在。释放热键的服务代码也已存在，但实际可用性取决于驱动协议和 Windows build 白名单；不要因为某台测试机显示了列表，就推断所有系统都能枚举或释放。通用的第三方应用热键修改尚未实现。2026-12-12 用户决定先发布未签名免费版：只做冲突检测，官网已提供手动下载，不能描述为完整的全局热键管理工具。正式驱动、签名、安装接入和独立兼容验证仍未完成；`installer/release.ps1` 继续阻止通过脚本正式发布。

测试驱动脚本会把 `OpenArkDrv` 配置为按需启动。具体电脑上的服务状态可能被单独调整，处理驱动问题时应核对当前状态、实际驱动路径和签名；不要把历史记录里的某次运行状态当成长期配置。

## 推荐阅读顺序

1. [`AGENTS.md`](../../AGENTS.md)：项目修改约定。
2. 本页：确认产品边界、当前能力和源码入口。
3. [`修改记录.md`](修改记录.md)：先看最近记录，再按任务关键词搜索历史。它很长；同一天的少数条目可能没有严格按时间倒序排列，判断先后时看标题时间戳。
4. 按任务打开下表中的主题 Wiki 和源码。Wiki 提供背景与限制，源码确认当前实际行为。

| 任务 | 先读文档 | 关键源码 |
| --- | --- | --- |
| 修改热键列表、详情、冲突检测界面 | [界面文案规范](界面文案规范.md)、[本地预览与调试](本地预览与调试.md) | `prototype/client/`、`src/ui/HotkeyBridge.*` |
| 排查扫描、归属、释放或冲突检测 | [正式驱动与分发](正式驱动与分发.md)、[`driver/test/README.md`](../../driver/test/README.md) | `src/core/HotkeyService.h`、`src/platform/windows/WindowsHotkeyService.*`、`src/platform/windows/DriverProtocol.h`、`src/platform/windows/OpenArkProtocol.h` |
| 调整驱动测试流程 | [`driver/test/README.md`](../../driver/test/README.md)、[正式驱动与分发](正式驱动与分发.md) | `driver/test/current/`、`driver/*.ps1` |
| 修改更新检查或安装包 | [更新与发布](更新与发布.md)、[正式驱动与分发](正式驱动与分发.md) | `src/ui/UpdateChecker.*`、`installer/`、`CMakeLists.txt` |
| 调整界面加载、热重载或日志 | [本地预览与调试](本地预览与调试.md) | `src/ui/MainWindow.*`、`src/ui/ClientHost.qml`、`src/main.cpp`、`scripts/` |

## 源码地图

| 路径 | 职责与注意事项 |
| --- | --- |
| `src/main.cpp` | 启动 Qt 应用，创建 `WindowsHotkeyService` 和主窗口；可通过 `HOTKEYHUB_DEV_LOG` 写入开发日志。 |
| `src/ui/MainWindow.*`、`src/ui/ClientHost.qml` | 桌面窗口、界面目录选择、WebEngine/WebChannel 宿主和实时重载。 |
| `prototype/client/` | HTML/CSS/JavaScript 界面源码。CMake 构建后会复制到可执行文件旁边的 `client/`；除非任务明确涉及构建产物，不要把复制目录当成主源码。 |
| `src/ui/HotkeyBridge.*` | 将界面调用桥接到扫描、释放、冲突检测和打开程序位置等本机操作。 |
| `src/core/HotkeyService.h` | 热键服务抽象接口；没有通用修改任意第三方应用热键的接口。 |
| `src/platform/windows/WindowsHotkeyService.*` | Windows 扫描、冲突检测、驱动选择、用户态回退和受限释放逻辑。 |
| `src/platform/windows/DriverProtocol.h` | HotKeyHub 正式驱动的协议约定，不代表驱动实现已经存在。 |
| `src/platform/windows/OpenArkProtocol.h`、`driver/test/` | 临时兼容测试驱动协议及其本地验证资料；不可与正式分发混为一谈。 |
| `src/ui/UpdateChecker.*`、`installer/` | 更新清单检查、安装器和发布脚本；2026-12-17 已按用户授权移除 `release.ps1` 的默认发布阻断并完成 1.0.0 未签名免费版（更新通道、官网与 GitHub Release），无正式驱动与未签名的能力边界仍适用。 |

## 开始和完成一项改动

1. 开始修改代码或项目文档前，阅读 [`修改记录.md`](修改记录.md) 顶部，再查阅与任务相关的文档和源码；不要只根据旧记录推断当前实现。
2. 修改界面文案前阅读[界面文案规范](界面文案规范.md)。
3. 完成实际改动后，在修改记录顶部追加本地时间（`YYYY-MM-DD HH:mm:ss +08:00`）、改动内容、涉及文件及验证结果；只记录已经完成并核实的事实，不改写其他历史记录。
4. 非网页项目的功能测试和 UI 验收由用户完成，除非当前任务明确要求 AI 执行。按需可做编译、语法检查或静态检查，并如实区分检查与功能验收。
5. 用户没有明确授权时，不打包或安装。驱动测试脚本会触及管理员权限、测试签名和驱动服务；发布脚本会打包并上传，只有当前任务明确授权后才执行这些操作。

## 容易误判的地方

- `build/`、`build-msvc/` 和可执行文件旁的 `client/` 是构建或运行产物；界面主源码在 `prototype/client/`。
- 本机测试驱动成功，只证明那台机器和那个样本的结果；不证明正式驱动、安全性、其他 Windows 版本或释放功能通过验证。
- 用户态回退结果中的“未知应用”是能力限制，不是进程识别失败后可以靠界面推断补全的信息。
- 修改记录是历史，不是规格书；若它与当前源代码或状态 Wiki 不一致，应先核实，并避免把历史状态写成现在的行为。
- 项目密钥和后续需要复用的信息统一保存在 `D:\BaiduSyncdisk\其它\系统秘钥\` 下对应项目的位置（HotKeyHub 为 `D:\BaiduSyncdisk\其它\系统秘钥\HotKeyHub\`）。以后需要保存密钥、凭据或可复用资料时，保存到该目录对应项目的文件夹内；只有当前环境实际可访问且任务需要时才查阅，不要把密钥、私钥或访问凭据复制到仓库文档、日志或聊天中。

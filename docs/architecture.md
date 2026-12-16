# HotKeyHub 当前架构

本文描述仓库当前的程序分层，并区分已实现代码、测试后端和未完成的正式驱动。最后核对：2026-11-12。

## 产品边界

HotKeyHub 是 Windows 桌面全局热键查看与管理工具。其目标是查看系统注册热键、识别所属进程、搜索筛选并执行受支持的释放操作，同时检查新组合是否可用。

通用地修改任意第三方应用的快捷键并不可靠。修改某个应用的设置需要专用适配器；当前没有这类通用接口。HotKeyHub 不扩展为 OpenArk 式的进程、内存、网络或反 rootkit 工具集。

## 程序分层

```text
HotKeyHub.exe
├─ Qt Quick window: MainWindow
│  └─ ClientHost.qml: Qt WebEngine + Qt WebChannel
│     └─ prototype/client: HTML / CSS / JavaScript
│        ├─ HotkeyBridge → HotkeyService → WindowsHotkeyService
│        └─ UpdateChecker → update manifest
└─ WindowsHotkeyService scan backends
   ├─ HotKeyHubDrv / DriverProtocol (formal driver implementation absent)
   ├─ OpenArkDrv / OpenArkProtocol (local test compatibility backend)
   └─ RegisterHotKey probe (limited occupancy fallback)
```

`HotkeyBridge` 是界面与本机热键服务之间的边界。界面不直接访问 Windows 内核数据。`UpdateChecker` 独立检查更新清单，不属于热键扫描链路。

## 扫描和操作状态

| 路径 | 当前用途 | 结果边界 |
| --- | --- | --- |
| `HotKeyHubDrv` + `DriverProtocol` | 未来正式枚举与移除协议 | 仓库目前只有用户态协议定义，没有可随产品分发的正式驱动实现。 |
| `OpenArkDrv` + `OpenArkProtocol` | 本机兼容测试 | 可在已配置的测试环境读取热键和进程信息；依赖 Windows 内部结构，不等于已验证正式方案。 |
| 用户态 `RegisterHotKey` 探测 | 驱动不可用或扫描失败时回退 | 只确认受测组合是否占用；不能返回所属进程，也不支持释放。 |

释放逻辑在服务层存在，但会受驱动响应和 Windows build 白名单约束；测试驱动上的结果不能推导为全版本支持。冲突检测检查请求的组合当前是否可注册，不代表可修改占用它的其他应用配置。

正式分发还需要实现并审核驱动、完成微软要求的签名流程、接入安装/卸载并验证受支持系统。当前安装器不包含正式驱动，`installer/release.ps1` 会阻止新的正式发布。详见 Wiki 的[正式驱动与分发](wiki/正式驱动与分发.md)。

## 主要源码入口

| 模块 | 源码 |
| --- | --- |
| 应用启动和开发日志 | `src/main.cpp` |
| 窗口、界面加载和热重载 | `src/ui/MainWindow.*`、`src/ui/ClientHost.qml` |
| WebEngine 界面源码 | `prototype/client/` |
| WebChannel 本机操作桥 | `src/ui/HotkeyBridge.*` |
| 服务抽象与数据模型 | `src/core/HotkeyService.h`、`src/core/HotkeyItem.h` |
| Windows 服务和进程信息 | `src/platform/windows/WindowsHotkeyService.*`、`src/platform/windows/ProcessResolver.*` |
| 驱动协议 | `src/platform/windows/DriverProtocol.h`、`src/platform/windows/OpenArkProtocol.h` |
| 更新检查 | `src/ui/UpdateChecker.*` |
| 安装器与发布 | `installer/` |

构建时 CMake 会将 `prototype/client/` 复制到可执行文件旁的 `client/`。一般界面改动应改源码目录；调试入口和覆盖目录见 [`docs/wiki/本地预览与调试.md`](wiki/本地预览与调试.md)。

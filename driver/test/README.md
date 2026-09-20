# 本地测试驱动

这里的 `OpenArkDrv64.sys` 只用于本机开发验证，不是最终发布驱动。

- 来源：OpenArk，<https://github.com/yyl-20020115/OpenArk>
- 许可证：上游 LGPL，正式分发时必须随包保留上游版权和许可证文本。
- 用途：在尚未完成 `HotKeyHubDrv.sys` 之前，验证真实热键、进程、PID、窗口和路径读取链路。
- 限制：驱动依赖 Windows 内部结构，只允许在测试签名模式下本机验证；最终安装包必须替换为 HotKeyHub 自有、签名并经过当前 Windows 版本验证的驱动。

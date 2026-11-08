# 本地测试驱动

这里的 `OpenArkDrv64.sys` 只用于本机开发验证，不是最终发布驱动。

- 来源：OpenArk，<https://github.com/yyl-20020115/OpenArk>
- 许可证：上游 LGPL，正式分发时必须随包保留上游版权和许可证文本。
- 用途：在尚未完成 `HotKeyHubDrv.sys` 之前，验证真实热键、进程、PID、窗口和路径读取链路。
- 限制：驱动依赖 Windows 内部结构，只允许在测试签名模式下本机验证；最终安装包必须替换为 HotKeyHub 自有、签名并经过当前 Windows 版本验证的驱动。

## 当前 Windows 版本测试驱动

`current/OpenArkCompatDriver.cpp` 是针对当前 Win32k 结构的本地测试实现。它在运行时从本机 `win32kfull.sys` 解析会话热键表位置，并从当前系统实际加载的 `win32k.sys` 获取会话状态函数；无法匹配时会安全失败，不使用旧版固定 `.data` 扫描结果。

构建需要 Windows Driver Kit 10.0.26100 和 Visual Studio Build Tools：

```powershell
& 'C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\MSBuild\Current\Bin\MSBuild.exe' `
  .\driver\test\current\OpenArkCompatDriver.vcxproj `
  /t:Rebuild /p:Configuration=Release /p:Platform=x64
```

生成的 `current\bin\OpenArkDrv64.sys` 仍需在管理员 PowerShell 中使用测试证书签名并加载；它不会随正式安装包发布。

## Windows 11 26H2（build 26300）

客户端允许 build 26300 进入只读枚举尝试：该机的 `win32kfull.sys` / `win32k.sys` 文件版本为 10.0.26100.9711，且 Windows 11 26H2 与 24H2、25H2 使用共享 servicing branch。测试驱动仍须在运行时解析预期的 Win32k 函数与表布局；解析失败时应停止读取并返回错误。

这只开放扫描路径，不代表已在该机器上完成运行验证，也不代表允许释放热键。释放路径继续使用 `DriverProtocol::isSupportedWindowsBuild` 的严格白名单。测试驱动需要由用户在管理员终端中显式签名并启动；不要把测试签名或该驱动用于正式发布。

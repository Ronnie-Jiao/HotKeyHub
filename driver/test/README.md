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

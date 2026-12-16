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

生成的 `current\bin\OpenArkDrv64.sys` 仍需在管理员 PowerShell 中使用测试证书签名并加载；它不会随正式安装包发布。两个脚本默认使用此文件，不再默认选择旧的 `test\OpenArkDrv64.sys`。如需指定其他测试驱动，准备和启动时都应传入同一个 `-DriverPath`。

仅在已知风险并决定进行本机驱动验证时，使用管理员 PowerShell 从仓库根目录执行：

```powershell
.\driver\prepare-test-signing.ps1
# 如脚本启用了测试签名模式，先手动重启 Windows。
.\driver\install-test-driver.ps1
```

准备脚本会启用 Windows 测试签名模式、使用本机测试证书签名驱动并注册按需启动的服务；它不会自动重启。启动脚本只加载指定文件，重启后需要再次手动启动。若同名服务的显示名称不是 HotKeyHub 测试驱动，脚本会拒绝修改；服务已经运行时也会停止操作，因为服务配置路径不能证明实际加载的是哪个文件。测试签名模式是否能使用还受系统启动和代码完整性策略限制。上述步骤不会安装正式驱动，也不证明驱动兼容当前 Windows 版本。

## Windows 11 26H2（build 26300）

客户端允许 build 26300 进入只读枚举尝试：该机的 `win32kfull.sys` / `win32k.sys` 文件版本为 10.0.26100.9711，且 Windows 11 26H2 与 24H2、25H2 使用共享 servicing branch。测试驱动仍须在运行时解析预期的 Win32k 函数与表布局；解析失败时应停止读取并返回错误。

对本机文件的静态检查发现 `win32kfull.sys` 中的导出及当前表偏移特征、`win32k.sys` 中的会话状态导出均存在。这不能验证节点布局、并发访问或运行安全性。

2026-11-09 在本机以已签名的 `current/win32ksys-bin/OpenArkDrv64Win32kSys.sys` 启动已有的 `OpenArkDrv` 按需服务，客户端成功显示热键列表；临时注册的 `Ctrl + Alt + Shift + F10` 及其进程 ID 与列表匹配，测试后已注销。该样本不能证明全部记录的准确性或驱动长期稳定性，释放热键也没有测试，且 build 26300 的释放路径仍被严格白名单阻止。

该服务仍为手动启动；Windows 重启后如需再次进行本机测试，需先确认测试签名状态、服务路径及签名，随后由管理员启动已有服务。不要把测试签名或该驱动用于正式发布。

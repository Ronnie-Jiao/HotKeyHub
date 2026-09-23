# HotKeyHub · 热键管家

HotKeyHub is a lightweight Windows hotkey inspector and manager.

项目 Wiki：[`docs/wiki/README.md`](docs/wiki/README.md)，包括[修改记录](docs/wiki/修改记录.md)。

## MVP

- Scan registered global hotkeys
- Resolve the owning process
- Search and filter hotkeys
- Release a registered hotkey
- Check whether a hotkey is already occupied
- Prepare an adapter layer for app-specific hotkey changes

> The first version deliberately does **not** include the broader process, memory, driver, network, scanner, or anti-rootkit features found in OpenArk.

## Architecture

```text
HotKeyHub.exe
├─ UI (Qt 6 Widgets)
├─ HotkeyService
├─ WindowsHotkeyService
└─ HotKeyHubDrv.sys (planned)
   ├─ ENUM_HOTKEYS
   └─ REMOVE_HOTKEY
```

The desktop app is initialized first. System-wide enumeration/removal will be implemented behind a small driver protocol so the UI stays independent from Windows-internal details.

## OpenArk reference

OpenArk is used as a technical reference for:
- system hotkey enumeration
- resolving PID/TID and hotkey metadata
- releasing a registered hotkey
- user-mode / kernel-mode communication

Reference repository:
https://github.com/yyl-20020115/OpenArk

No OpenArk source code is copied into the initial scaffold. If LGPL-covered code is imported later, it must retain its original copyright/license notices and be isolated clearly under `third_party/` or another documented boundary.

## Build

Requirements:
- Windows 10/11
- Visual Studio 2022
- CMake 3.24+
- Qt 6 (Widgets)

Example:

```powershell
cmake -S . -B build -DCMAKE_PREFIX_PATH="C:/Qt/6.x.x/msvc2022_64"
cmake --build build --config Release
```

## Project status

Current phase: **bootstrap / architecture**

The UI and service boundaries are initialized. Kernel-backed hotkey enumeration/removal is the next milestone.

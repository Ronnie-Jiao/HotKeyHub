# HotKeyHub architecture

## Product boundary

HotKeyHub is not an anti-rootkit toolkit. It is a focused Windows hotkey manager.

P0:
- enumerate registered global hotkeys
- identify owning process
- filter/search
- release a hotkey
- show process path/window title

P1:
- conflict probing
- app-specific adapters for persistent hotkey changes
- operation history
- startup scan

Out of scope:
- process manager
- memory editor
- generic driver manager
- SSDT / IDT / WFP / NDIS
- PE/ELF scanner
- DLL injection
- malware analysis

## Layers

```text
UI
  ↓
HotkeyService
  ↓
WindowsHotkeyService
  ↓
DriverProtocol
  ↓
HotKeyHubDrv.sys
```

The UI never depends on win32k internals.

The driver backend owns Windows-internal implementation details and must validate the OS build before modifying kernel data.

## "Modify hotkey" strategy

There is no reliable universal operation that changes an arbitrary third-party program's hotkey while preserving that program's original behavior.

HotKeyHub therefore separates:

1. **Release** — remove the existing registration.
2. **Conflict check** — probe whether a new combination is currently available.
3. **Modify** — handled by app-specific adapters that edit that application's own settings/configuration.

A future experimental remapping layer may be added separately, but it must not be presented as equivalent to changing the original application's configuration.

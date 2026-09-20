# HotKeyHub Driver

The repository contains the user-mode protocol. Full ownership details and
release require `HotKeyHubDrv.sys`; the native client does not turn user-mode
conflict probes into application records because Windows does not expose the
owning PID/path through that API.

The driver milestone is deliberately small:

1. expose a single device: `\\.\HotKeyHubDrv`
2. support `Enumerate`
3. support `Remove`
4. return only the metadata HotKeyHub needs
5. fail closed on unknown Windows builds

When the device is unavailable, the native client reports `driver-unavailable`
and keeps the list empty so that the formal list never contains guessed or
unattributed application data.

The user-mode protocol lives in:

`src/platform/windows/DriverProtocol.h`

## OpenArk reference points

Technical reference:
- `src/OpenArkDrv/kwingui/ops-hotkey/`
- `src/OpenArkDrv/arkdrv-api/api-wingui/`

OpenArk's current hotkey implementation enumerates and removes entries from the Windows hotkey table. It does not provide a generic "change another application's hotkey" operation.

Before importing LGPL-covered source, keep the licensing boundary explicit and preserve upstream notices.

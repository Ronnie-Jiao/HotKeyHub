# HotKeyHub Driver

The first repository bootstrap intentionally does not copy OpenArk's kernel driver code.

The driver milestone is deliberately small:

1. expose a single device: `\\.\HotKeyHubDrv`
2. support `Enumerate`
3. support `Remove`
4. return only the metadata HotKeyHub needs
5. fail closed on unknown Windows builds

The user-mode protocol lives in:

`src/platform/windows/DriverProtocol.h`

## OpenArk reference points

Technical reference:
- `src/OpenArkDrv/kwingui/ops-hotkey/`
- `src/OpenArkDrv/arkdrv-api/api-wingui/`

OpenArk's current hotkey implementation enumerates and removes entries from the Windows hotkey table. It does not provide a generic "change another application's hotkey" operation.

Before importing LGPL-covered source, keep the licensing boundary explicit and preserve upstream notices.

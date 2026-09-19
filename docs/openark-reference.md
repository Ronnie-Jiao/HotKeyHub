# OpenArk reference map

Reference repository:
https://github.com/yyl-20020115/OpenArk

## What HotKeyHub needs

### Kernel hotkey enumeration/removal

OpenArk:
`src/OpenArkDrv/kwingui/ops-hotkey/`

Useful concepts:
- locate the Windows hotkey table
- enumerate hotkey records
- resolve PID/TID
- remove a matching record

### User/kernel communication

OpenArk:
`src/OpenArkDrv/arkdrv-api/api-wingui/`

Useful concepts:
- a small operation enum
- packed hotkey metadata
- IOCTL-based request/response boundary

### UI behavior

OpenArk:
`src/OpenArk/kernel/kernel.cpp`

Useful concepts only:
- refresh list
- filter list
- delete selected hotkey
- enrich results with process/window information

## What not to bring over

Do not import OpenArk's:
- process manager
- memory tools
- driver manager
- callback/filter/network modules
- scanners/bundlers
- generic kernel toolkit UI

## License boundary

OpenArk is LGPL-licensed.

The initial HotKeyHub scaffold is original code and only documents OpenArk as a reference.

If source is copied or modified later:
- preserve upstream copyright headers
- preserve the applicable LGPL text/notices
- isolate imported code clearly
- document local modifications

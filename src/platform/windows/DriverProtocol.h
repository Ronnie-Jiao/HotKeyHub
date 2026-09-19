#pragma once

#ifdef _WIN32
#include <Windows.h>
#include <winioctl.h>
#endif

#include <cstdint>

namespace HotKeyHub::DriverProtocol {

inline constexpr wchar_t kDevicePath[] = L"\\\\.\\HotKeyHubDrv";
inline constexpr std::uint32_t kProtocolVersion = 1;
inline constexpr std::uint32_t kMaxProcessName = 64;

enum class Operation : std::uint32_t {
    Enumerate = 1,
    Remove = 2,
};

#pragma pack(push, 1)

struct RequestHeader {
    std::uint32_t protocolVersion = kProtocolVersion;
    Operation operation = Operation::Enumerate;
};

struct HotkeyIdentity {
    std::uint32_t pid = 0;
    std::uint32_t tid = 0;
    std::uint32_t hotkeyId = 0;
};

struct RemoveRequest {
    RequestHeader header;
    HotkeyIdentity identity;
};

struct HotkeyRecord {
    wchar_t processName[kMaxProcessName] = {};
    std::uint64_t windowHandle = 0;
    std::uint64_t hotkeyObject = 0;

    std::uint32_t pid = 0;
    std::uint32_t tid = 0;
    std::uint32_t virtualKey = 0;
    std::uint32_t modifiers = 0;
    std::uint32_t hotkeyId = 0;
};

struct EnumerateResponse {
    std::uint32_t protocolVersion = kProtocolVersion;
    std::uint32_t count = 0;
    HotkeyRecord records[1];
};

#pragma pack(pop)

#ifdef _WIN32
inline constexpr DWORD kIoctlHotkey =
    CTL_CODE(FILE_DEVICE_UNKNOWN, 0x900, METHOD_BUFFERED, FILE_ANY_ACCESS);
#endif

} // namespace HotKeyHub::DriverProtocol

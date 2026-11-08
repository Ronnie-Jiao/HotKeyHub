#pragma once

#ifdef _WIN32
#include <Windows.h>
#include <winioctl.h>
#endif

#include <cstdint>
#include <cstddef>

namespace HotKeyHub::DriverProtocol {

inline constexpr wchar_t kDevicePath[] = L"\\\\.\\HotKeyHubDrv";
inline constexpr std::uint32_t kProtocolVersion = 1;
inline constexpr std::uint32_t kMaxProcessName = 64;
inline constexpr std::size_t kMaxResponseBytes = 4 * 1024 * 1024;
inline constexpr std::uint32_t kMaxResponseRecords = 65536;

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

inline constexpr std::size_t kEnumerateHeaderSize =
    offsetof(EnumerateResponse, records);

inline constexpr bool isResponseShapeSafe(
    std::uint32_t count,
    std::size_t returnedBytes) noexcept
{
    if (returnedBytes < kEnumerateHeaderSize || count > kMaxResponseRecords) {
        return false;
    }

    const std::size_t availableBytes = returnedBytes - kEnumerateHeaderSize;
    return static_cast<std::size_t>(count) <=
        availableBytes / sizeof(HotkeyRecord);
}

inline constexpr bool isSupportedWindowsBuild(std::uint32_t build) noexcept
{
    // The driver relies on private Windows internals. Keep this allow-list
    // explicit for operations that can mutate the hotkey table, and fail
    // closed when a new Windows build has not been checked.
    switch (build) {
    case 19041:
    case 19042:
    case 19043:
    case 19044:
    case 19045:
    case 22000:
    case 22621:
    case 22631:
    case 26100:
    case 26200:
        return true;
    default:
        return false;
    }
}

inline constexpr bool isCandidateScanWindowsBuild(std::uint32_t build) noexcept
{
    // Windows 11 26H2 (26300) shares its servicing branch with 24H2/25H2.
    // Permit read-only enumeration to reach the test driver's runtime layout
    // checks, but do not treat this as validation for removing a hotkey.
    return build == 26300 || isSupportedWindowsBuild(build);
}

static_assert(sizeof(RequestHeader) == 8);
static_assert(sizeof(HotkeyIdentity) == 12);
static_assert(sizeof(RemoveRequest) == 20);
static_assert(kEnumerateHeaderSize == 8);

#ifdef _WIN32
inline constexpr DWORD kIoctlHotkey =
    CTL_CODE(FILE_DEVICE_UNKNOWN, 0x900, METHOD_BUFFERED, FILE_ANY_ACCESS);
#endif

} // namespace HotKeyHub::DriverProtocol

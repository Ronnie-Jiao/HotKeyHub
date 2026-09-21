#pragma once

#ifdef _WIN32
#include <Windows.h>
#include <winioctl.h>
#endif

#include <cstddef>
#include <cstdint>

namespace HotKeyHub::OpenArkProtocol {

// Temporary development backend. The release package must replace this with
// the signed HotKeyHubDrv.sys implementation and DriverProtocol.h contract.
inline constexpr wchar_t kDevicePath[] = L"\\\\.\\OpenArkDrv";
inline constexpr std::uint32_t kDriverType = 41827;
inline constexpr std::uint32_t kHotkeyIoctlFunction = 0x900;
inline constexpr std::uint32_t kHotkeyPlaceholderId = 0x99887766;
inline constexpr std::uint32_t kMaxProbeVirtualKey = 0x80;
inline constexpr std::size_t kMaxResponseBytes = 4 * 1024 * 1024;
inline constexpr std::uint32_t kMaxResponseRecords = 65536;

enum class Operation : std::uint32_t {
    Enumerate = 0,
    Remove = 1,
};

#pragma pack(push, 1)

struct HotkeyRecord {
    std::uint8_t processName[64] = {};
    std::uint32_t windowHandle = 0;
    std::uint16_t modifiers1 = 0;
    std::uint16_t modifiers2 = 0;
    std::uint32_t virtualKey = 0;
    std::uint32_t hotkeyId = 0;
    std::uint32_t pid = 0;
    std::uint32_t tid = 0;
    std::uint64_t hotkeyObject = 0;
};

struct EnumerateResponse {
    std::uint32_t count = 0;
    HotkeyRecord records[1];
};

#pragma pack(pop)

inline constexpr std::size_t kEnumerateHeaderSize = offsetof(EnumerateResponse, records);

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

#ifdef _WIN32
inline constexpr DWORD kIoctlHotkey =
    CTL_CODE(kDriverType, kHotkeyIoctlFunction, METHOD_BUFFERED, FILE_ANY_ACCESS);
#endif

static_assert(sizeof(HotkeyRecord) == 96);
static_assert(kEnumerateHeaderSize == 4);

} // namespace HotKeyHub::OpenArkProtocol

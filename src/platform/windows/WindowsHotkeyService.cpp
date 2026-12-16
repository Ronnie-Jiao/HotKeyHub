#include "WindowsHotkeyService.h"

#include "DriverProtocol.h"
#include "HotkeyFormatter.h"
#include "OpenArkProtocol.h"
#include "ProcessResolver.h"

#include <QByteArray>
#include <QString>

#include <array>
#include <cstddef>
#include <cstring>
#include <utility>

#ifdef _WIN32
#include <Windows.h>
#endif

namespace HotKeyHub {

#ifdef _WIN32
namespace {

class UniqueHandle {
public:
    explicit UniqueHandle(HANDLE handle = INVALID_HANDLE_VALUE) : handle_(handle) {}
    ~UniqueHandle()
    {
        if (handle_ != INVALID_HANDLE_VALUE && handle_ != nullptr) {
            CloseHandle(handle_);
        }
    }

    UniqueHandle(const UniqueHandle&) = delete;
    UniqueHandle& operator=(const UniqueHandle&) = delete;

    HANDLE get() const { return handle_; }
    bool valid() const { return handle_ != INVALID_HANDLE_VALUE && handle_ != nullptr; }

private:
    HANDLE handle_;
};

UniqueHandle openDevice(const wchar_t* devicePath, DWORD* error = nullptr)
{
    const HANDLE handle = CreateFileW(
        devicePath,
        GENERIC_READ | GENERIC_WRITE,
        0,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr);
    if (error) {
        *error = handle == INVALID_HANDLE_VALUE ? GetLastError() : ERROR_SUCCESS;
    }
    return UniqueHandle(handle);
}

class OpenArkHotkeyProbe {
public:
    OpenArkHotkeyProbe()
    {
        for (UINT virtualKey = 1;
             virtualKey <= OpenArkProtocol::kMaxProbeVirtualKey;
             ++virtualKey) {
            if (RegisterHotKey(
                    nullptr,
                    OpenArkProtocol::kHotkeyPlaceholderId + virtualKey,
                    MOD_ALT | MOD_NOREPEAT,
                    virtualKey)) {
                registered_[virtualKey] = true;
            }
        }
    }

    ~OpenArkHotkeyProbe()
    {
        for (UINT virtualKey = 1;
             virtualKey <= OpenArkProtocol::kMaxProbeVirtualKey;
             ++virtualKey) {
            if (registered_[virtualKey]) {
                UnregisterHotKey(
                    nullptr,
                    OpenArkProtocol::kHotkeyPlaceholderId + virtualKey);
            }
        }
    }

    OpenArkHotkeyProbe(const OpenArkHotkeyProbe&) = delete;
    OpenArkHotkeyProbe& operator=(const OpenArkHotkeyProbe&) = delete;

private:
    std::array<bool, OpenArkProtocol::kMaxProbeVirtualKey + 1> registered_{};
};

QString win32ErrorMessage(DWORD error)
{
    wchar_t* message = nullptr;
    const DWORD length = FormatMessageW(
        FORMAT_MESSAGE_ALLOCATE_BUFFER |
            FORMAT_MESSAGE_FROM_SYSTEM |
            FORMAT_MESSAGE_IGNORE_INSERTS,
        nullptr,
        error,
        MAKELANGID(LANG_NEUTRAL, SUBLANG_DEFAULT),
        reinterpret_cast<wchar_t*>(&message),
        0,
        nullptr);

    QString result;
    if (length != 0 && message != nullptr) {
        result = QString::fromWCharArray(message).trimmed();
        LocalFree(message);
    }

    if (result.isEmpty()) {
        result = QStringLiteral("Win32 error %1").arg(error);
    }
    return result;
}

bool deviceIsMissing(DWORD error)
{
    return error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND ||
        error == ERROR_DEV_NOT_EXIST || error == ERROR_DEVICE_NOT_CONNECTED;
}

QString deviceOpenError(DWORD error)
{
    if (deviceIsMissing(error)) {
        return QStringLiteral("未找到正在运行的热键驱动。");
    }
    if (error == ERROR_ACCESS_DENIED) {
        return QStringLiteral("没有访问热键驱动的权限。");
    }
    if (error == ERROR_SHARING_VIOLATION) {
        return QStringLiteral("热键驱动正被占用。");
    }
    return QStringLiteral("无法连接热键驱动（错误码 %1）：%2")
        .arg(error)
        .arg(win32ErrorMessage(error));
}

bool currentWindowsBuild(DWORD* build)
{
    if (!build) {
        return false;
    }

    using RtlGetVersion = LONG(WINAPI*)(OSVERSIONINFOEXW*);
    const HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    const auto rtlGetVersion = ntdll == nullptr
        ? nullptr
        : reinterpret_cast<RtlGetVersion>(GetProcAddress(ntdll, "RtlGetVersion"));
    if (!rtlGetVersion) {
        return false;
    }

    OSVERSIONINFOEXW version = {};
    version.dwOSVersionInfoSize = sizeof(version);
    if (rtlGetVersion(&version) != 0) {
        return false;
    }

    *build = version.dwBuildNumber;
    return true;
}

QString driverProcessName(const DriverProtocol::HotkeyRecord& record)
{
    std::size_t length = 0;
    while (length < DriverProtocol::kMaxProcessName && record.processName[length] != L'\0') {
        ++length;
    }

    return QString::fromWCharArray(record.processName, static_cast<int>(length)).trimmed();
}

QString openArkProcessName(const OpenArkProtocol::HotkeyRecord& record)
{
    std::size_t length = 0;
    while (length < sizeof(record.processName) && record.processName[length] != '\0') {
        ++length;
    }

    return QString::fromLocal8Bit(
        reinterpret_cast<const char*>(record.processName),
        static_cast<int>(length)).trimmed();
}

bool scanOpenArkDriver(
    HANDLE driver,
    QList<HotkeyItem>* result,
    QString* errorMessage)
{
    if (!result) {
        return false;
    }

    // OpenArk's driver locates the Win32k hotkey table after user mode has
    // materialized the per-key slots with temporary registrations.
    const OpenArkHotkeyProbe hotkeyProbe;
    DWORD operation = static_cast<DWORD>(OpenArkProtocol::Operation::Enumerate);
    DWORD returned = 0;
    DWORD capacity = 128 * 1024;
    QByteArray output;
    for (;;) {
        output.resize(static_cast<qsizetype>(capacity));
        returned = 0;
        const BOOL ok = DeviceIoControl(
            driver,
            OpenArkProtocol::kIoctlHotkey,
            &operation,
            sizeof(operation),
            output.data(),
            static_cast<DWORD>(output.size()),
            &returned,
            nullptr);
        if (ok) {
            break;
        }

        const DWORD error = GetLastError();
        if ((error == ERROR_MORE_DATA || error == ERROR_INSUFFICIENT_BUFFER) &&
            capacity < OpenArkProtocol::kMaxResponseBytes &&
            returned <= OpenArkProtocol::kMaxResponseBytes) {
            const auto nextCapacity = qMax(static_cast<std::size_t>(capacity) * 2,
                                           static_cast<std::size_t>(returned));
            capacity = static_cast<DWORD>(qMin(nextCapacity, OpenArkProtocol::kMaxResponseBytes));
            continue;
        }

        if (errorMessage) {
            *errorMessage = error == ERROR_GEN_FAILURE
                ? QStringLiteral("测试驱动已连接，但无法解析当前 Windows 版本的热键表。")
                : QStringLiteral("测试驱动读取失败（错误码 %1）：%2")
                      .arg(error)
                      .arg(win32ErrorMessage(error));
        }
        return false;
    }

    if (returned < OpenArkProtocol::kEnumerateHeaderSize ||
        returned > static_cast<DWORD>(output.size())) {
        if (errorMessage) {
            *errorMessage = QStringLiteral("测试驱动返回的数据不完整。");
        }
        return false;
    }

    const auto* response =
        reinterpret_cast<const OpenArkProtocol::EnumerateResponse*>(output.constData());
    if (!OpenArkProtocol::isResponseShapeSafe(response->count, returned)) {
        if (errorMessage) {
            *errorMessage = QStringLiteral("测试驱动返回了无效的热键记录数量。");
        }
        return false;
    }

    result->reserve(static_cast<qsizetype>(response->count));
    for (std::uint32_t i = 0; i < response->count; ++i) {
        const auto& record = response->records[i];
        HotkeyItem item;
        item.backend = QStringLiteral("openark");
        item.pid = record.pid;
        item.tid = record.tid;
        item.virtualKey = record.virtualKey;
        item.modifiers = static_cast<quint32>(record.modifiers1) |
            static_cast<quint32>(record.modifiers2);
        item.hotkeyId = record.hotkeyId;
        item.windowHandle = static_cast<quintptr>(record.windowHandle);
        item.hotkeyObject = static_cast<quintptr>(record.hotkeyObject);

        const ProcessInfo process = ProcessResolver::resolve(
            item.pid,
            item.windowHandle,
            openArkProcessName(record));
        item.processName = process.processName;
        item.processPath = process.processPath;
        item.windowTitle = process.windowTitle;
        item.hotkey = formatHotkey(item.modifiers, item.virtualKey);
        result->push_back(std::move(item));
    }

    if (errorMessage) {
        errorMessage->clear();
    }
    return true;
}

// RegisterHotKey reports ERROR_HOTKEY_ALREADY_REGISTERED when another
// application (or Windows itself) already owns a combination. Probing the
// common modifier/key space needs no driver, no elevation and reads no
// kernel structures, so the client always has a usable hotkey list.
QList<HotkeyItem> scanUserModeHotkeys()
{
    constexpr UINT modifierSets[] = {
        MOD_CONTROL,
        MOD_ALT,
        MOD_SHIFT,
        MOD_CONTROL | MOD_ALT,
        MOD_CONTROL | MOD_SHIFT,
        MOD_ALT | MOD_SHIFT,
        MOD_CONTROL | MOD_ALT | MOD_SHIFT,
    };

    const std::array<UINT, 63> virtualKeys = {
        'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
        'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
        VK_F1, VK_F2, VK_F3, VK_F4, VK_F5, VK_F6,
        VK_F7, VK_F8, VK_F9, VK_F10, VK_F11, VK_F12,
        VK_SPACE, VK_TAB, VK_RETURN, VK_ESCAPE, VK_BACK,
        VK_INSERT, VK_DELETE, VK_HOME, VK_END,
        VK_PRIOR, VK_NEXT, VK_LEFT, VK_UP, VK_RIGHT, VK_DOWN,
    };

    constexpr int kProbeId = 0xBFFD;
    QList<HotkeyItem> items;
    for (const UINT modifiers : modifierSets) {
        for (const UINT virtualKey : virtualKeys) {
            if (RegisterHotKey(
                    nullptr,
                    kProbeId,
                    modifiers | MOD_NOREPEAT,
                    virtualKey)) {
                UnregisterHotKey(nullptr, kProbeId);
                continue;
            }
            if (GetLastError() != ERROR_HOTKEY_ALREADY_REGISTERED) {
                continue;
            }

            HotkeyItem item;
            item.backend = QStringLiteral("probe");
            item.modifiers = modifiers;
            item.virtualKey = virtualKey;
            item.hotkey = formatHotkey(modifiers, virtualKey);
            items.push_back(std::move(item));
        }
    }
    return items;
}

bool releaseOpenArkHotkey(HANDLE driver, const HotkeyItem& item, QString* errorMessage)
{
    const DWORD operation = static_cast<DWORD>(OpenArkProtocol::Operation::Remove);
    OpenArkProtocol::HotkeyRecord record;
    record.hotkeyId = item.hotkeyId;
    record.pid = item.pid;
    record.tid = item.tid;

    QByteArray input(
        static_cast<qsizetype>(sizeof(operation) + sizeof(record)),
        Qt::Uninitialized);
    std::memcpy(input.data(), &operation, sizeof(operation));
    std::memcpy(input.data() + sizeof(operation), &record, sizeof(record));

    DWORD returned = 0;
    const BOOL ok = DeviceIoControl(
        driver,
        OpenArkProtocol::kIoctlHotkey,
        input.data(),
        static_cast<DWORD>(input.size()),
        nullptr,
        0,
        &returned,
        nullptr);
    if (!ok && errorMessage) {
        *errorMessage = QStringLiteral("释放真实热键失败：%1")
                            .arg(win32ErrorMessage(GetLastError()));
    }
    return ok == TRUE;
}

} // namespace
#endif

HotkeyServiceStatus WindowsHotkeyService::lastStatus() const
{
    return lastStatus_;
}

void WindowsHotkeyService::setStatus(HotkeyServiceStatus status)
{
    lastStatus_ = status;
}

QList<HotkeyItem> WindowsHotkeyService::scan(QString* errorMessage)
{
    QList<HotkeyItem> result;

#ifndef _WIN32
    setStatus(HotkeyServiceStatus::UnsupportedPlatform);
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub 目前仅支持 Windows 系统。");
    }
    return result;
#else
    // A driver provides process ownership and hotkey IDs. Without one the
    // client still gets a usable list from user-mode probing instead of an
    // error banner; probing never reads kernel structures and needs no elevation.
    const auto useUserModeProbe = [this, errorMessage]() {
        setStatus(HotkeyServiceStatus::UserModeProbe);
        if (errorMessage) {
            errorMessage->clear();
        }
        return scanUserModeHotkeys();
    };

    DWORD build = 0;
    if (!currentWindowsBuild(&build) ||
        !DriverProtocol::isCandidateScanWindowsBuild(build)) {
        return useUserModeProbe();
    }

    DWORD driverOpenError = ERROR_SUCCESS;
    auto driver = openDevice(DriverProtocol::kDevicePath, &driverOpenError);
    if (!driver.valid()) {
        DWORD testDriverOpenError = ERROR_SUCCESS;
        auto testDriver = openDevice(OpenArkProtocol::kDevicePath, &testDriverOpenError);
        if (testDriver.valid()) {
            QString testDriverError;
            if (scanOpenArkDriver(testDriver.get(), &result, &testDriverError)) {
                setStatus(HotkeyServiceStatus::Ready);
                if (errorMessage) {
                    errorMessage->clear();
                }
                return result;
            }
            Q_UNUSED(testDriverError);
            return useUserModeProbe();
        }

        Q_UNUSED(driverOpenError);
        Q_UNUSED(testDriverOpenError);
        return useUserModeProbe();
    }

    DriverProtocol::RequestHeader request;
    request.operation = DriverProtocol::Operation::Enumerate;

    QByteArray output(
        static_cast<qsizetype>(DriverProtocol::kMaxResponseBytes),
        Qt::Uninitialized);
    DWORD returned = 0;

    const BOOL ok = DeviceIoControl(
        driver.get(),
        DriverProtocol::kIoctlHotkey,
        &request,
        sizeof(request),
        output.data(),
        static_cast<DWORD>(output.size()),
        &returned,
        nullptr);

    if (!ok || returned < DriverProtocol::kEnumerateHeaderSize) {
        return useUserModeProbe();
    }

    const auto* response =
        reinterpret_cast<const DriverProtocol::EnumerateResponse*>(output.constData());

    if (response->protocolVersion != DriverProtocol::kProtocolVersion ||
        !DriverProtocol::isResponseShapeSafe(response->count, returned)) {
        return useUserModeProbe();
    }

    result.reserve(static_cast<qsizetype>(response->count));
    for (std::uint32_t i = 0; i < response->count; ++i) {
        const auto& record = response->records[i];

        HotkeyItem item;
        item.backend = QStringLiteral("hotkeyhub");
        item.pid = record.pid;
        item.tid = record.tid;
        item.virtualKey = record.virtualKey;
        item.modifiers = record.modifiers;
        item.hotkeyId = record.hotkeyId;
        item.windowHandle = static_cast<quintptr>(record.windowHandle);
        item.hotkeyObject = static_cast<quintptr>(record.hotkeyObject);

        const ProcessInfo process = ProcessResolver::resolve(
            item.pid,
            item.windowHandle,
            driverProcessName(record));
        item.processName = process.processName;
        item.processPath = process.processPath;
        item.windowTitle = process.windowTitle;
        item.hotkey = formatHotkey(item.modifiers, item.virtualKey);

        result.push_back(std::move(item));
    }

    setStatus(HotkeyServiceStatus::Ready);
    if (errorMessage) {
        errorMessage->clear();
    }
    return result;
#endif
}

bool WindowsHotkeyService::release(
    const HotkeyItem& item,
    QString* errorMessage)
{
#ifndef _WIN32
    Q_UNUSED(item);
    setStatus(HotkeyServiceStatus::UnsupportedPlatform);
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub 目前仅支持 Windows 系统。");
    }
    return false;
#else
    if (item.pid == 0 || item.hotkeyId == 0) {
        setStatus(HotkeyServiceStatus::InvalidRequest);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "热键标识不完整，出于安全考虑已阻止释放。");
        }
        return false;
    }

    DWORD build = 0;
    if (!currentWindowsBuild(&build) ||
        !DriverProtocol::isSupportedWindowsBuild(build)) {
        setStatus(HotkeyServiceStatus::UnsupportedWindowsBuild);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "当前 Windows 版本尚未通过 HotKeyHub 驱动的兼容性验证，出于安全考虑已阻止释放。");
        }
        return false;
    }

    const bool useOpenArk = item.backend.compare(QStringLiteral("openark"), Qt::CaseInsensitive) == 0;
    if (!item.backend.isEmpty() &&
        !useOpenArk &&
        item.backend.compare(QStringLiteral("hotkeyhub"), Qt::CaseInsensitive) != 0) {
        setStatus(HotkeyServiceStatus::InvalidRequest);
        if (errorMessage) {
            *errorMessage = QStringLiteral("未知的驱动后端，释放操作已阻止。");
        }
        return false;
    }

    DWORD driverOpenError = ERROR_SUCCESS;
    auto driver = openDevice(
        useOpenArk ? OpenArkProtocol::kDevicePath : DriverProtocol::kDevicePath,
        &driverOpenError);
    if (!driver.valid()) {
        setStatus(HotkeyServiceStatus::DriverUnavailable);
        if (errorMessage) {
            *errorMessage = deviceOpenError(driverOpenError);
        }
        return false;
    }

    if (useOpenArk) {
        const bool ok = releaseOpenArkHotkey(driver.get(), item, errorMessage);
        setStatus(ok ? HotkeyServiceStatus::Ready : HotkeyServiceStatus::DriverIoError);
        return ok;
    }

    DriverProtocol::RemoveRequest request;
    request.header.operation = DriverProtocol::Operation::Remove;
    request.identity.pid = item.pid;
    request.identity.tid = item.tid;
    request.identity.hotkeyId = item.hotkeyId;

    DWORD returned = 0;
    const BOOL ok = DeviceIoControl(
        driver.get(),
        DriverProtocol::kIoctlHotkey,
        &request,
        sizeof(request),
        nullptr,
        0,
        &returned,
        nullptr);

    if (!ok) {
        setStatus(HotkeyServiceStatus::DriverIoError);
        if (errorMessage) {
            *errorMessage = QStringLiteral("无法释放热键：%1")
                                .arg(win32ErrorMessage(GetLastError()));
        }
        return false;
    }

    Q_UNUSED(returned);
    setStatus(HotkeyServiceStatus::Ready);
    if (errorMessage) {
        errorMessage->clear();
    }
    return true;
#endif
}

bool WindowsHotkeyService::isAvailable(
    quint32 modifiers,
    quint32 virtualKey,
    QString* errorMessage)
{
#ifndef _WIN32
    Q_UNUSED(modifiers);
    Q_UNUSED(virtualKey);
    setStatus(HotkeyServiceStatus::UnsupportedPlatform);
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub 目前仅支持 Windows 系统。");
    }
    return false;
#else
    constexpr UINT kKnownModifiers = MOD_ALT | MOD_CONTROL | MOD_SHIFT | MOD_WIN;
    if (virtualKey == 0 || virtualKey > 0xFF ||
        (static_cast<UINT>(modifiers) & ~kKnownModifiers) != 0) {
        setStatus(HotkeyServiceStatus::InvalidRequest);
        if (errorMessage) {
            *errorMessage = QStringLiteral("该快捷方式包含不支持的按键或修饰键。");
        }
        return false;
    }

    constexpr int kProbeId = 0xBFFE;
    const UINT flags = static_cast<UINT>(modifiers) | MOD_NOREPEAT;
    const BOOL registered = RegisterHotKey(
        nullptr,
        kProbeId,
        flags,
        static_cast<UINT>(virtualKey));

    if (registered) {
        UnregisterHotKey(nullptr, kProbeId);
        setStatus(HotkeyServiceStatus::Ready);
        if (errorMessage) {
            errorMessage->clear();
        }
        return true;
    }

    setStatus(HotkeyServiceStatus::ConflictDetected);
    if (errorMessage) {
        const DWORD error = GetLastError();
        *errorMessage = error == ERROR_HOTKEY_ALREADY_REGISTERED
            ? QStringLiteral("该组合已被占用或已被 Windows 保留。")
            : QStringLiteral("Windows 拒绝了该快捷方式：%1")
                  .arg(win32ErrorMessage(error));
    }
    return false;
#endif
}

} // namespace HotKeyHub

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

UniqueHandle openDevice(const wchar_t* devicePath)
{
    return UniqueHandle(CreateFileW(
        devicePath,
        GENERIC_READ | GENERIC_WRITE,
        0,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr));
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
    BOOL ok = DeviceIoControl(
        driver,
        OpenArkProtocol::kIoctlHotkey,
        &operation,
        sizeof(operation),
        nullptr,
        0,
        &returned,
        nullptr);

    if (!ok) {
        const DWORD error = GetLastError();
        if (error != ERROR_MORE_DATA || returned == 0 ||
            returned > OpenArkProtocol::kMaxResponseBytes) {
            if (errorMessage) {
                *errorMessage = error == ERROR_GEN_FAILURE
                    ? QStringLiteral(
                        "测试驱动已连接，但无法解析当前 Windows 版本的热键表。"
                        "请加载针对当前系统编译的测试驱动。")
                    : QStringLiteral("测试驱动读取失败（错误码 %1）：%2")
                          .arg(error)
                          .arg(win32ErrorMessage(error));
            }
            return false;
        }

        QByteArray output(
            static_cast<qsizetype>(returned),
            Qt::Uninitialized);
        ok = DeviceIoControl(
            driver,
            OpenArkProtocol::kIoctlHotkey,
            &operation,
            sizeof(operation),
            output.data(),
            static_cast<DWORD>(output.size()),
            &returned,
            nullptr);
        if (!ok) {
            const DWORD retryError = GetLastError();
            if (errorMessage) {
                *errorMessage = retryError == ERROR_GEN_FAILURE
                    ? QStringLiteral(
                        "测试驱动已连接，但无法解析当前 Windows 版本的热键表。"
                        "请加载针对当前系统编译的测试驱动。")
                    : QStringLiteral("测试驱动读取失败（错误码 %1）：%2")
                          .arg(retryError)
                          .arg(win32ErrorMessage(retryError));
            }
            return false;
        }

        if (returned < OpenArkProtocol::kEnumerateHeaderSize) {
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

    if (errorMessage) {
        errorMessage->clear();
    }
    return true;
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
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return result;
#else
    DWORD build = 0;
    if (!currentWindowsBuild(&build) ||
        !DriverProtocol::isSupportedWindowsBuild(build)) {
        setStatus(HotkeyServiceStatus::UnsupportedWindowsBuild);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "This Windows build has not been verified for the HotKeyHub driver. "
                "The scan was blocked for safety.");
        }
        return result;
    }

    auto driver = openDevice(DriverProtocol::kDevicePath);
    if (!driver.valid()) {
        auto testDriver = openDevice(OpenArkProtocol::kDevicePath);
        if (testDriver.valid()) {
            QString testDriverError;
            if (scanOpenArkDriver(testDriver.get(), &result, &testDriverError)) {
                setStatus(HotkeyServiceStatus::Ready);
                if (errorMessage) {
                    errorMessage->clear();
                }
                return result;
            }

            setStatus(HotkeyServiceStatus::DriverIoError);
            if (errorMessage) {
                *errorMessage = testDriverError;
            }
            return result;
        }

        setStatus(HotkeyServiceStatus::DriverUnavailable);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "未安装或未运行 HotKeyHubDrv。测试阶段还需要管理员加载兼容驱动；"
                "在驱动可用前不显示无法确认归属的记录。");
        }
        return result;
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

    if (!ok) {
        setStatus(HotkeyServiceStatus::DriverIoError);
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver enumeration failed: %1")
                                .arg(win32ErrorMessage(GetLastError()));
        }
        return result;
    }

    if (returned < DriverProtocol::kEnumerateHeaderSize) {
        setStatus(HotkeyServiceStatus::InvalidDriverResponse);
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver returned an incomplete response.");
        }
        return result;
    }

    const auto* response =
        reinterpret_cast<const DriverProtocol::EnumerateResponse*>(output.constData());

    if (response->protocolVersion != DriverProtocol::kProtocolVersion) {
        setStatus(HotkeyServiceStatus::ProtocolMismatch);
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver protocol version mismatch.");
        }
        return result;
    }

    if (!DriverProtocol::isResponseShapeSafe(response->count, returned)) {
        setStatus(HotkeyServiceStatus::InvalidDriverResponse);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "Driver returned an invalid record count or response size.");
        }
        return result;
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
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return false;
#else
    if (item.pid == 0 || item.hotkeyId == 0) {
        setStatus(HotkeyServiceStatus::InvalidRequest);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "The hotkey identity is incomplete; release was blocked for safety.");
        }
        return false;
    }

    DWORD build = 0;
    if (!currentWindowsBuild(&build) ||
        !DriverProtocol::isSupportedWindowsBuild(build)) {
        setStatus(HotkeyServiceStatus::UnsupportedWindowsBuild);
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "This Windows build has not been verified for the HotKeyHub driver. "
                "The release was blocked for safety.");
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

    auto driver = openDevice(
        useOpenArk ? OpenArkProtocol::kDevicePath : DriverProtocol::kDevicePath);
    if (!driver.valid()) {
        setStatus(HotkeyServiceStatus::DriverUnavailable);
        if (errorMessage) {
            *errorMessage = useOpenArk
                ? QStringLiteral("测试兼容驱动未安装或未运行。")
                : QStringLiteral("HotKeyHubDrv 未安装或未运行。");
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
            *errorMessage = QStringLiteral("Unable to release hotkey: %1")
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
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return false;
#else
    constexpr UINT kKnownModifiers = MOD_ALT | MOD_CONTROL | MOD_SHIFT | MOD_WIN;
    if (virtualKey == 0 || virtualKey > 0xFF ||
        (static_cast<UINT>(modifiers) & ~kKnownModifiers) != 0) {
        setStatus(HotkeyServiceStatus::InvalidRequest);
        if (errorMessage) {
            *errorMessage = QStringLiteral("The shortcut contains an unsupported key or modifier.");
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
            ? QStringLiteral("This combination is already occupied or reserved by Windows.")
            : QStringLiteral("Windows rejected this shortcut: %1")
                  .arg(win32ErrorMessage(error));
    }
    return false;
#endif
}

} // namespace HotKeyHub

#include "WindowsHotkeyService.h"

#include "DriverProtocol.h"
#include "HotkeyFormatter.h"

#include <QByteArray>
#include <QString>

#include <array>
#include <cstddef>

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

UniqueHandle openDriver()
{
    return UniqueHandle(CreateFileW(
        DriverProtocol::kDevicePath,
        GENERIC_READ | GENERIC_WRITE,
        0,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr));
}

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

QString processPath(quint32 pid)
{
    UniqueHandle process(OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid));
    if (!process.valid()) {
        return {};
    }

    std::array<wchar_t, 32768> buffer = {};
    DWORD size = static_cast<DWORD>(buffer.size());
    if (!QueryFullProcessImageNameW(process.get(), 0, buffer.data(), &size)) {
        return {};
    }

    return QString::fromWCharArray(buffer.data(), static_cast<int>(size));
}

QString windowTitle(quintptr handle)
{
    if (handle == 0) {
        return {};
    }

    const HWND hwnd = reinterpret_cast<HWND>(handle);
    const int length = GetWindowTextLengthW(hwnd);
    if (length <= 0) {
        return {};
    }

    QString title(length + 1, Qt::Uninitialized);
    const int copied = GetWindowTextW(hwnd, title.data(), length + 1);
    title.truncate(qMax(0, copied));
    return title;
}

} // namespace
#endif

QList<HotkeyItem> WindowsHotkeyService::scan(QString* errorMessage)
{
    QList<HotkeyItem> result;

#ifndef _WIN32
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return result;
#else
    auto driver = openDriver();
    if (!driver.valid()) {
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "HotKeyHubDrv is not installed or not running. "
                "The UI is ready, but system-wide hotkey enumeration still needs the driver backend.");
        }
        return result;
    }

    DriverProtocol::RequestHeader request;
    request.operation = DriverProtocol::Operation::Enumerate;

    QByteArray output(1024 * 1024, Qt::Uninitialized);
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
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver enumeration failed: %1")
                                .arg(win32ErrorMessage(GetLastError()));
        }
        return result;
    }

    if (returned < offsetof(DriverProtocol::EnumerateResponse, records)) {
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver returned an invalid response.");
        }
        return result;
    }

    const auto* response =
        reinterpret_cast<const DriverProtocol::EnumerateResponse*>(output.constData());

    if (response->protocolVersion != DriverProtocol::kProtocolVersion) {
        if (errorMessage) {
            *errorMessage = QStringLiteral("Driver protocol version mismatch.");
        }
        return result;
    }

    const std::size_t headerSize = offsetof(DriverProtocol::EnumerateResponse, records);
    const std::size_t availableRecords =
        (returned - headerSize) / sizeof(DriverProtocol::HotkeyRecord);
    const std::size_t count = qMin<std::size_t>(response->count, availableRecords);

    result.reserve(static_cast<qsizetype>(count));

    for (std::size_t i = 0; i < count; ++i) {
        const auto& record = response->records[i];

        HotkeyItem item;
        item.pid = record.pid;
        item.tid = record.tid;
        item.virtualKey = record.virtualKey;
        item.modifiers = record.modifiers;
        item.hotkeyId = record.hotkeyId;
        item.windowHandle = static_cast<quintptr>(record.windowHandle);
        item.hotkeyObject = static_cast<quintptr>(record.hotkeyObject);

        item.processName = QString::fromWCharArray(record.processName);
        item.processPath = processPath(item.pid);
        item.windowTitle = windowTitle(item.windowHandle);
        item.hotkey = formatHotkey(item.modifiers, item.virtualKey);

        result.push_back(std::move(item));
    }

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
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return false;
#else
    auto driver = openDriver();
    if (!driver.valid()) {
        if (errorMessage) {
            *errorMessage = QStringLiteral("HotKeyHubDrv is not installed or not running.");
        }
        return false;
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
        if (errorMessage) {
            *errorMessage = QStringLiteral("Unable to release hotkey: %1")
                                .arg(win32ErrorMessage(GetLastError()));
        }
        return false;
    }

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
    if (errorMessage) {
        *errorMessage = QStringLiteral("HotKeyHub currently supports Windows only.");
    }
    return false;
#else
    constexpr int kProbeId = 0xBFFE;
    const UINT flags = static_cast<UINT>(modifiers) | MOD_NOREPEAT;

    const BOOL registered = RegisterHotKey(
        nullptr,
        kProbeId,
        flags,
        static_cast<UINT>(virtualKey));

    if (registered) {
        UnregisterHotKey(nullptr, kProbeId);
        if (errorMessage) {
            errorMessage->clear();
        }
        return true;
    }

    if (errorMessage) {
        *errorMessage = QStringLiteral("This combination is already occupied or reserved by Windows.");
    }
    return false;
#endif
}

} // namespace HotKeyHub

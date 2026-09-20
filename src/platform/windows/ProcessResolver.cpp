#include "ProcessResolver.h"

#include <QFileInfo>

#include <algorithm>
#include <array>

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

QString resolveProcessPath(quint32 pid)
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

QString resolveWindowTitle(quintptr handle)
{
    if (handle == 0) {
        return {};
    }

    const HWND hwnd = reinterpret_cast<HWND>(handle);
    const int reportedLength = GetWindowTextLengthW(hwnd);
    if (reportedLength <= 0) {
        return {};
    }

    constexpr int kMaxWindowTitleLength = 4096;
    const int length = std::min(reportedLength, kMaxWindowTitleLength);
    std::wstring title(static_cast<size_t>(length) + 1, L'\0');
    const int copied = GetWindowTextW(hwnd, title.data(), static_cast<int>(title.size()));
    if (copied <= 0) {
        return {};
    }

    return QString::fromWCharArray(title.data(), copied);
}

} // namespace
#endif

ProcessInfo ProcessResolver::resolve(
    quint32 pid,
    quintptr windowHandle,
    const QString& fallbackProcessName)
{
    ProcessInfo result;
    result.processName = fallbackProcessName.trimmed();

#ifndef _WIN32
    Q_UNUSED(pid);
    Q_UNUSED(windowHandle);
    return result;
#else
    result.processPath = resolveProcessPath(pid);
    result.windowTitle = resolveWindowTitle(windowHandle);

    if (result.processName.isEmpty() && !result.processPath.isEmpty()) {
        result.processName = QFileInfo(result.processPath).fileName();
    }

    return result;
#endif
}

} // namespace HotKeyHub

#pragma once

#include <QString>
#include <QtGlobal>

namespace HotKeyHub {

struct ProcessInfo {
    QString processName;
    QString processPath;
    QString windowTitle;
};

class ProcessResolver final {
public:
    static ProcessInfo resolve(
        quint32 pid,
        quintptr windowHandle,
        const QString& fallbackProcessName = {});
};

} // namespace HotKeyHub

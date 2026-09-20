#pragma once

#include <QString>
#include <QtGlobal>

namespace HotKeyHub {

struct HotkeyItem {
    QString hotkey;
    QString processName;
    QString processPath;
    QString windowTitle;
    QString backend;

    quint32 pid = 0;
    quint32 tid = 0;
    quint32 virtualKey = 0;
    quint32 modifiers = 0;
    quint32 hotkeyId = 0;

    quintptr windowHandle = 0;
    quintptr hotkeyObject = 0;
};

} // namespace HotKeyHub

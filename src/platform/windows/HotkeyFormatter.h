#pragma once

#include <QString>
#include <QtGlobal>

namespace HotKeyHub {

QString formatHotkey(quint32 modifiers, quint32 virtualKey);

} // namespace HotKeyHub

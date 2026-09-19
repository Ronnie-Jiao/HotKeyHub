#include "HotkeyFormatter.h"

#include <QStringList>

#ifdef _WIN32
#include <Windows.h>
#endif

namespace HotKeyHub {

namespace {

QString virtualKeyName(quint32 virtualKey)
{
#ifdef _WIN32
    if (virtualKey == 0) {
        return {};
    }

    if (virtualKey >= 'A' && virtualKey <= 'Z') {
        return QChar(static_cast<char16_t>(virtualKey));
    }

    if (virtualKey >= '0' && virtualKey <= '9') {
        return QChar(static_cast<char16_t>(virtualKey));
    }

    if (virtualKey >= VK_F1 && virtualKey <= VK_F24) {
        return QStringLiteral("F%1").arg(virtualKey - VK_F1 + 1);
    }

    const UINT scanCode = MapVirtualKeyW(virtualKey, MAPVK_VK_TO_VSC);
    if (scanCode != 0) {
        wchar_t buffer[128] = {};
        const LONG lParam = static_cast<LONG>(scanCode << 16);
        if (GetKeyNameTextW(lParam, buffer, 128) > 0) {
            return QString::fromWCharArray(buffer);
        }
    }

    return QStringLiteral("VK 0x%1").arg(virtualKey, 2, 16, QLatin1Char('0')).toUpper();
#else
    return QStringLiteral("VK %1").arg(virtualKey);
#endif
}

} // namespace

QString formatHotkey(quint32 modifiers, quint32 virtualKey)
{
    QStringList parts;

#ifdef _WIN32
    if ((modifiers & MOD_CONTROL) != 0) {
        parts << QStringLiteral("Ctrl");
    }
    if ((modifiers & MOD_ALT) != 0) {
        parts << QStringLiteral("Alt");
    }
    if ((modifiers & MOD_SHIFT) != 0) {
        parts << QStringLiteral("Shift");
    }
    if ((modifiers & MOD_WIN) != 0) {
        parts << QStringLiteral("Win");
    }
#else
    Q_UNUSED(modifiers);
#endif

    const QString keyName = virtualKeyName(virtualKey);
    if (!keyName.isEmpty()) {
        parts << keyName;
    }

    return parts.isEmpty() ? QStringLiteral("Unknown") : parts.join(QStringLiteral(" + "));
}

} // namespace HotKeyHub

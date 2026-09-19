#pragma once

#include <QList>
#include <QString>

#include "HotkeyItem.h"

namespace HotKeyHub {

class HotkeyService {
public:
    virtual ~HotkeyService() = default;

    virtual QList<HotkeyItem> scan(QString* errorMessage = nullptr) = 0;
    virtual bool release(const HotkeyItem& item, QString* errorMessage = nullptr) = 0;

    // This checks whether Windows would currently allow HotKeyHub to register
    // the requested combination. It is useful for conflict detection.
    virtual bool isAvailable(
        quint32 modifiers,
        quint32 virtualKey,
        QString* errorMessage = nullptr) = 0;

    // Generic modification of another application's hotkey is intentionally
    // not part of the base contract. App-specific adapters will be added later.
};

} // namespace HotKeyHub

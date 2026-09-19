#pragma once

#include "core/HotkeyService.h"

namespace HotKeyHub {

class WindowsHotkeyService final : public HotkeyService {
public:
    QList<HotkeyItem> scan(QString* errorMessage = nullptr) override;
    bool release(const HotkeyItem& item, QString* errorMessage = nullptr) override;
    bool isAvailable(
        quint32 modifiers,
        quint32 virtualKey,
        QString* errorMessage = nullptr) override;
};

} // namespace HotKeyHub

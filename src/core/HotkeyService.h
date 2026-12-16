#pragma once

#include <QList>
#include <QString>

#include "HotkeyItem.h"

namespace HotKeyHub {

enum class HotkeyServiceStatus {
    Ready,
    UnsupportedPlatform,
    UnsupportedWindowsBuild,
    DriverUnavailable,
    DriverIoError,
    ProtocolMismatch,
    InvalidDriverResponse,
    InvalidRequest,
    ConflictDetected,
    UserModeProbe,
};

inline QString hotkeyServiceStatusCode(HotkeyServiceStatus status)
{
    switch (status) {
    case HotkeyServiceStatus::Ready:
        return QStringLiteral("ready");
    case HotkeyServiceStatus::UnsupportedPlatform:
        return QStringLiteral("unsupported-platform");
    case HotkeyServiceStatus::UnsupportedWindowsBuild:
        return QStringLiteral("unsupported-windows-build");
    case HotkeyServiceStatus::DriverUnavailable:
        return QStringLiteral("driver-unavailable");
    case HotkeyServiceStatus::DriverIoError:
        return QStringLiteral("driver-io-error");
    case HotkeyServiceStatus::ProtocolMismatch:
        return QStringLiteral("protocol-mismatch");
    case HotkeyServiceStatus::InvalidDriverResponse:
        return QStringLiteral("invalid-driver-response");
    case HotkeyServiceStatus::InvalidRequest:
        return QStringLiteral("invalid-request");
    case HotkeyServiceStatus::ConflictDetected:
        return QStringLiteral("conflict-detected");
    case HotkeyServiceStatus::UserModeProbe:
        return QStringLiteral("user-mode-probe");
    }

    return QStringLiteral("unknown");
}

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

    virtual HotkeyServiceStatus lastStatus() const
    {
        return HotkeyServiceStatus::Ready;
    }

    // Generic modification of another application's hotkey is intentionally
    // not part of the base contract. App-specific adapters will be added later.
};

} // namespace HotKeyHub

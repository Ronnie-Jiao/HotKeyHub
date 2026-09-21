#pragma once

#include <QObject>
#include <QHash>
#include <QVariantMap>

#include "core/HotkeyService.h"

namespace HotKeyHub {

class HotkeyBridge final : public QObject {
    Q_OBJECT

public:
    explicit HotkeyBridge(HotkeyService* service, QObject* parent = nullptr);

    Q_INVOKABLE QVariantMap scan();
    Q_INVOKABLE QVariantMap release(
        quint32 pid,
        quint32 tid,
        quint32 hotkeyId,
        const QString& backend);
    Q_INVOKABLE QVariantMap checkConflict(quint32 modifiers, quint32 virtualKey);
    Q_INVOKABLE QVariantMap openLocation(const QString& processPath);

private:
    QVariantMap result(bool ok, const QString& error = {}) const;
    QVariantMap itemToMap(const HotkeyItem& item);

    HotkeyService* service_ = nullptr;
    QHash<QString, QString> iconCache_;
};

} // namespace HotKeyHub

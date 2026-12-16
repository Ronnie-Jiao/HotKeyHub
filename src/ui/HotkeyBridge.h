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
    Q_INVOKABLE QVariantMap openDocument(const QString& relativePath);
    Q_INVOKABLE QString loadOperationHistory() const;
    Q_INVOKABLE bool saveOperationHistory(const QString& json);

    Q_INVOKABLE QVariantMap startupState();
    Q_INVOKABLE QVariantMap setStartupEnabled(bool enabled);
    Q_INVOKABLE QVariantMap loadSettings() const;
    Q_INVOKABLE QVariantMap saveSettings(const QString& json);
    Q_INVOKABLE QVariantMap appInfo();

    Q_INVOKABLE void startWindowDrag();
    Q_INVOKABLE void minimizeWindow();
    Q_INVOKABLE void toggleMaximizeWindow();
    Q_INVOKABLE void closeWindow();
    Q_INVOKABLE void setWindowTheme(bool dark);

private:
    QVariantMap result(bool ok, const QString& error = {}) const;
    QVariantMap itemToMap(const HotkeyItem& item);

    HotkeyService* service_ = nullptr;
    QHash<QString, QString> iconCache_;
    bool scanned_ = false;
};

} // namespace HotKeyHub

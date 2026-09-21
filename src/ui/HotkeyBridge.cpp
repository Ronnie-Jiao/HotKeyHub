#include "HotkeyBridge.h"

#include "platform/windows/HotkeyFormatter.h"

#include <QBuffer>
#include <QDesktopServices>
#include <QFileIconProvider>
#include <QFileInfo>
#include <QImage>
#include <QUrl>

namespace HotKeyHub {

namespace {

QVariantList hotkeyParts(const QString& hotkey)
{
    QVariantList parts;
    const QStringList values = hotkey.split(QStringLiteral(" + "), Qt::SkipEmptyParts);
    for (const QString& value : values) {
        parts.push_back(value);
    }
    return parts;
}

QString displayName(const HotkeyItem& item)
{
    const QString executable = QFileInfo(item.processPath).fileName();
    if (!executable.isEmpty()) {
        return QFileInfo(executable).completeBaseName();
    }
    return item.processName.isEmpty() ? QStringLiteral("未知应用") : item.processName;
}

QString hexValue(quintptr value)
{
    return QStringLiteral("0x%1").arg(
        QString::number(static_cast<qulonglong>(value), 16).toUpper());
}

QString encodeApplicationIcon(const QString& processPath)
{
    const QFileInfo file(processPath);
    if (!file.exists() || !file.isFile()) {
        return {};
    }

    const QIcon icon = QFileIconProvider().icon(file);
    if (icon.isNull()) {
        return {};
    }

    const QImage image = icon.pixmap(QSize(48, 48)).toImage();
    if (image.isNull()) {
        return {};
    }

    QByteArray png;
    QBuffer buffer(&png);
    if (!buffer.open(QIODevice::WriteOnly) || !image.save(&buffer, "PNG")) {
        return {};
    }

    return QStringLiteral("data:image/png;base64,")
        + QString::fromLatin1(png.toBase64());
}

} // namespace

HotkeyBridge::HotkeyBridge(HotkeyService* service, QObject* parent)
    : QObject(parent),
      service_(service)
{
    setObjectName(QStringLiteral("hotkeyBridge"));
}

QVariantMap HotkeyBridge::result(bool ok, const QString& error) const
{
    QVariantMap value;
    value.insert(QStringLiteral("ok"), ok);
    value.insert(
        QStringLiteral("status"),
        service_ ? hotkeyServiceStatusCode(service_->lastStatus())
                 : QStringLiteral("service-unavailable"));
    value.insert(QStringLiteral("error"), error);
    return value;
}

QVariantMap HotkeyBridge::itemToMap(const HotkeyItem& item)
{
    QVariantMap value;
    const bool canRelease = item.pid != 0 && item.hotkeyId != 0;
    const QString app = displayName(item);
    const QString executable = QFileInfo(item.processPath).fileName();
    const QString fallbackExecutable = executable.isEmpty()
        ? (item.processName.isEmpty() ? QStringLiteral("未知应用") : item.processName)
        : executable;
    const QString icon = app.isEmpty() ? QStringLiteral("?") : app.left(1).toUpper();
    const QString identity = canRelease
        ? QStringLiteral("%1:%2:%3").arg(item.pid).arg(item.tid).arg(item.hotkeyId)
        : QStringLiteral("probe:%1:%2").arg(item.modifiers).arg(item.virtualKey);

    value.insert(QStringLiteral("id"), identity);
    value.insert(QStringLiteral("keys"), hotkeyParts(item.hotkey));
    value.insert(QStringLiteral("hotkey"), item.hotkey);
    value.insert(QStringLiteral("app"), app);
    value.insert(QStringLiteral("exe"), fallbackExecutable);
    value.insert(QStringLiteral("icon"), icon);
    value.insert(QStringLiteral("iconClass"), QStringLiteral("teal"));
    if (!item.processPath.isEmpty()) {
        const auto cached = iconCache_.constFind(item.processPath);
        const QString iconSource = cached == iconCache_.constEnd()
            ? encodeApplicationIcon(item.processPath)
            : cached.value();
        if (cached == iconCache_.constEnd()) {
            iconCache_.insert(item.processPath, iconSource);
        }
        value.insert(QStringLiteral("iconSource"), iconSource);
    }
    value.insert(
        QStringLiteral("pid"),
        canRelease ? QStringLiteral("%1 / %2").arg(item.pid).arg(item.tid)
                   : QStringLiteral("未知 / 未知"));
    value.insert(
        QStringLiteral("path"),
        item.processPath.isEmpty() ? QStringLiteral("暂无法识别所属程序") : item.processPath);
    value.insert(QStringLiteral("window"), item.windowTitle);
    value.insert(QStringLiteral("company"), QString());
    value.insert(QStringLiteral("desc"), app);
    value.insert(QStringLiteral("version"), QString());
    value.insert(
        QStringLiteral("type"),
        canRelease ? QStringLiteral("全局热键（系统级）")
                   : QStringLiteral("用户态探测（仅确认占用）"));
    value.insert(QStringLiteral("hotkeyId"), hexValue(item.hotkeyId));
    value.insert(QStringLiteral("hwnd"), hexValue(item.windowHandle));
    value.insert(QStringLiteral("thread"), QString::number(item.tid));
    value.insert(QStringLiteral("object"), hexValue(item.hotkeyObject));
    value.insert(QStringLiteral("created"), QString());
    value.insert(QStringLiteral("pidValue"), item.pid);
    value.insert(QStringLiteral("tidValue"), item.tid);
    value.insert(QStringLiteral("hotkeyIdValue"), item.hotkeyId);
    value.insert(QStringLiteral("virtualKey"), item.virtualKey);
    value.insert(QStringLiteral("modifiers"), item.modifiers);
    value.insert(QStringLiteral("windowHandle"), item.windowHandle);
    value.insert(QStringLiteral("hotkeyObject"), item.hotkeyObject);
    value.insert(
        QStringLiteral("backend"),
        item.backend.isEmpty() ? QStringLiteral("hotkeyhub") : item.backend);
    value.insert(QStringLiteral("canRelease"), canRelease);
    value.insert(QStringLiteral("ownerKnown"), canRelease);
    return value;
}

QVariantMap HotkeyBridge::scan()
{
    if (!service_) {
        return result(false, QStringLiteral("The hotkey service is unavailable."));
    }

    QString error;
    const QList<HotkeyItem> items = service_->scan(&error);
    QVariantMap value = result(error.isEmpty(), error);
    QVariantList records;
    records.reserve(items.size());
    for (const HotkeyItem& item : items) {
        records.push_back(itemToMap(item));
    }
    value.insert(QStringLiteral("items"), records);
    value.insert(QStringLiteral("count"), records.size());
    return value;
}

QVariantMap HotkeyBridge::release(
    quint32 pid,
    quint32 tid,
    quint32 hotkeyId,
    const QString& backend)
{
    if (!service_) {
        return result(false, QStringLiteral("The hotkey service is unavailable."));
    }

    HotkeyItem item;
    item.pid = pid;
    item.tid = tid;
    item.hotkeyId = hotkeyId;
    item.backend = backend;

    QString error;
    const bool ok = service_->release(item, &error);
    return result(ok, error);
}

QVariantMap HotkeyBridge::checkConflict(quint32 modifiers, quint32 virtualKey)
{
    if (!service_) {
        return result(false, QStringLiteral("The hotkey service is unavailable."));
    }

    QString error;
    const bool available = service_->isAvailable(modifiers, virtualKey, &error);
    const HotkeyServiceStatus status = service_->lastStatus();
    const bool requestCompleted =
        available || status == HotkeyServiceStatus::ConflictDetected;

    QVariantMap value = result(requestCompleted, error);
    value.insert(QStringLiteral("available"), available);
    return value;
}

QVariantMap HotkeyBridge::openLocation(const QString& processPath)
{
    const QFileInfo file(processPath);
    if (processPath.trimmed().isEmpty() || !file.exists()) {
        return result(false, QStringLiteral("The process path is unavailable."));
    }

    const bool opened = QDesktopServices::openUrl(
        QUrl::fromLocalFile(file.absolutePath()));
    return result(
        opened,
        opened ? QString() : QStringLiteral("Unable to open the process location."));
}

} // namespace HotKeyHub

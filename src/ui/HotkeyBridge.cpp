#include "HotkeyBridge.h"

#include "platform/windows/HotkeyFormatter.h"

#include <QBuffer>
#include <QColor>
#include <QCoreApplication>
#include <QDebug>
#include <QDesktopServices>
#include <QDir>
#include <QFileIconProvider>
#include <QFileInfo>
#include <QImage>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QJsonValue>
#include <QQuickView>
#include <QSaveFile>
#include <QSettings>
#include <QStandardPaths>
#include <QSysInfo>
#include <QUrl>
#include <QWindow>

#ifdef _WIN32
#include <Windows.h>
#include <dwmapi.h>
#endif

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

QString appDataFilePath(const QString& fileName)
{
    const QString directory =
        QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
    if (directory.isEmpty()) {
        return {};
    }
    QDir().mkpath(directory);
    return QDir(directory).filePath(fileName);
}

QString operationHistoryFilePath()
{
    return appDataFilePath(QStringLiteral("operation-history.json"));
}

QString startupRegistryPath()
{
    return QStringLiteral(
        "HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run");
}

// The Run entry stores the quoted absolute path of the running executable,
// which is exactly what Explorer launches after sign-in.
QString startupEntryCommand()
{
    const QString path = QCoreApplication::applicationFilePath();
    if (path.isEmpty()) {
        return {};
    }
    return QStringLiteral("\"%1\"").arg(QDir::toNativeSeparators(path));
}

QString normalizedExecutablePath(QString value)
{
    value = value.trimmed();
    if (value.size() >= 2 && value.startsWith(QLatin1Char('"'))
        && value.endsWith(QLatin1Char('"'))) {
        value = value.mid(1, value.size() - 2);
    }
    return QDir::fromNativeSeparators(QDir::cleanPath(value.trimmed()));
}

bool startupEntryEnabled(QString* storedCommand = nullptr)
{
#ifdef _WIN32
    QSettings settings(startupRegistryPath(), QSettings::NativeFormat);
    const QString stored = settings.value(QStringLiteral("HotKeyHub")).toString();
    if (storedCommand) {
        *storedCommand = stored;
    }
    if (settings.status() != QSettings::NoError) {
        return false;
    }
    const QString expected = normalizedExecutablePath(startupEntryCommand());
    return !stored.isEmpty() && !expected.isEmpty()
        && normalizedExecutablePath(stored).compare(expected, Qt::CaseInsensitive) == 0;
#else
    Q_UNUSED(storedCommand);
    return false;
#endif
}

bool writeStartupEntry(bool enabled, QString* errorMessage)
{
#ifdef _WIN32
    QSettings settings(startupRegistryPath(), QSettings::NativeFormat);
    if (enabled) {
        settings.setValue(QStringLiteral("HotKeyHub"), startupEntryCommand());
    } else {
        settings.remove(QStringLiteral("HotKeyHub"));
    }
    settings.sync();
    if (settings.status() != QSettings::NoError) {
        if (errorMessage) {
            *errorMessage = QStringLiteral(
                "无法写入开机启动项，请检查系统权限或安全软件拦截。");
        }
        return false;
    }
    if (errorMessage) {
        errorMessage->clear();
    }
    return true;
#else
    Q_UNUSED(enabled);
    if (errorMessage) {
        *errorMessage = QStringLiteral("开机启动仅支持 Windows 系统。");
    }
    return false;
#endif
}

bool isElevatedProcess()
{
#ifdef _WIN32
    HANDLE token = nullptr;
    if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &token)) {
        return false;
    }
    TOKEN_ELEVATION elevation = {};
    DWORD size = 0;
    const bool ok = GetTokenInformation(
        token, TokenElevation, &elevation, sizeof(elevation), &size) != 0;
    CloseHandle(token);
    return ok && elevation.TokenIsElevated != 0;
#else
    return false;
#endif
}

QString windowsBuildNumber()
{
#ifdef _WIN32
    using RtlGetVersion = LONG(WINAPI*)(OSVERSIONINFOEXW*);
    const HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    const auto rtlGetVersion = ntdll == nullptr
        ? nullptr
        : reinterpret_cast<RtlGetVersion>(GetProcAddress(ntdll, "RtlGetVersion"));
    if (!rtlGetVersion) {
        return {};
    }
    OSVERSIONINFOEXW version = {};
    version.dwOSVersionInfoSize = sizeof(version);
    if (rtlGetVersion(&version) != 0) {
        return {};
    }
    return QString::number(version.dwBuildNumber);
#else
    return {};
#endif
}

// ProductName still reads "Windows 10" on Windows 11, so the build number
// decides which name to show before DisplayVersion (for example 25H2).
QString windowsVersionLabel()
{
#ifdef _WIN32
    QSettings key(
        QStringLiteral("HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"),
        QSettings::NativeFormat);
    const QString product = key.value(QStringLiteral("ProductName")).toString().trimmed();
    const QString display = key.value(QStringLiteral("DisplayVersion")).toString().trimmed();
    const QString build = key.value(QStringLiteral("CurrentBuildNumber")).toString().trimmed();
    QString name = product.isEmpty() ? QStringLiteral("Windows") : product;
    if (build.toInt() >= 22000) {
        name = QStringLiteral("Windows 11");
    }
    if (!display.isEmpty()) {
        name += QLatin1Char(' ') + display;
    }
    return name;
#else
    return QStringLiteral("Windows");
#endif
}

QString backendLabel(HotkeyServiceStatus status)
{
    switch (status) {
    case HotkeyServiceStatus::Ready:
        return QStringLiteral("驱动模式");
    case HotkeyServiceStatus::UnsupportedPlatform:
        return QStringLiteral("不支持的系统");
    case HotkeyServiceStatus::UserModeProbe:
    case HotkeyServiceStatus::DriverUnavailable:
    case HotkeyServiceStatus::UnsupportedWindowsBuild:
    case HotkeyServiceStatus::DriverIoError:
    case HotkeyServiceStatus::ProtocolMismatch:
    case HotkeyServiceStatus::InvalidDriverResponse:
        return QStringLiteral("用户态探测");
    case HotkeyServiceStatus::ConflictDetected:
    case HotkeyServiceStatus::InvalidRequest:
        return QStringLiteral("就绪");
    }
    return QStringLiteral("未知");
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
    const bool ownerKnown = item.pid != 0;
    const bool canRelease = ownerKnown && item.hotkeyId != 0;
    const QString app = displayName(item);
    const QString executable = QFileInfo(item.processPath).fileName();
    const QString fallbackExecutable = executable.isEmpty()
        ? (item.processName.isEmpty() ? QStringLiteral("未知应用") : item.processName)
        : executable;
    const QString icon = app.isEmpty() ? QStringLiteral("?") : app.left(1).toUpper();
    const QString identity = ownerKnown
        ? QStringLiteral("%1:%2:%3:%4:%5")
              .arg(item.pid).arg(item.tid).arg(item.hotkeyId).arg(item.modifiers).arg(item.virtualKey)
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
        ownerKnown ? QStringLiteral("%1 / %2").arg(item.pid).arg(item.tid)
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
        item.backend.compare(QStringLiteral("probe"), Qt::CaseInsensitive) == 0
            ? QStringLiteral("用户态探测（仅确认占用）")
            : QStringLiteral("全局热键（系统级）"));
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
    value.insert(QStringLiteral("ownerKnown"), ownerKnown);
    return value;
}

QVariantMap HotkeyBridge::scan()
{
    if (!service_) {
        return result(false, QStringLiteral("热键服务当前不可用。"));
    }

    QString error;
    const QList<HotkeyItem> items = service_->scan(&error);
    scanned_ = true;
    qInfo().noquote() << "[scan] backend=" << hotkeyServiceStatusCode(service_->lastStatus())
            << "items=" << items.size()
            << "error=" << (error.isEmpty() ? QStringLiteral("-") : error);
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
        return result(false, QStringLiteral("热键服务当前不可用。"));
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
        return result(false, QStringLiteral("热键服务当前不可用。"));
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
        return result(false, QStringLiteral("进程路径不可用。"));
    }

    const bool opened = QDesktopServices::openUrl(
        QUrl::fromLocalFile(file.absolutePath()));
    return result(
        opened,
        opened ? QString() : QStringLiteral("无法打开进程所在位置。"));
}

QVariantMap HotkeyBridge::openDocument(const QString& relativePath)
{
    const QDir base(QCoreApplication::applicationDirPath());
    const QString basePath = QDir::fromNativeSeparators(QDir::cleanPath(base.absolutePath()));
    const QString candidate =
        QDir::fromNativeSeparators(QDir::cleanPath(base.absoluteFilePath(relativePath)));
    if (relativePath.trimmed().isEmpty()
        || (candidate.compare(basePath, Qt::CaseInsensitive) != 0
            && !candidate.startsWith(basePath + QLatin1Char('/'), Qt::CaseInsensitive))) {
        return result(false, QStringLiteral("文件路径不合法。"));
    }

    const QFileInfo file(candidate);
    if (!file.exists() || !file.isFile()) {
        return result(false, QStringLiteral("许可说明文件不存在，请重新安装。"));
    }

    const bool opened = QDesktopServices::openUrl(
        QUrl::fromLocalFile(file.absoluteFilePath()));
    return result(
        opened,
        opened ? QString() : QStringLiteral("无法打开许可说明文件。"));
}

void HotkeyBridge::startWindowDrag()
{
    if (auto* window = qobject_cast<QWindow*>(parent())) {
        window->startSystemMove();
    }
}

void HotkeyBridge::minimizeWindow()
{
    if (auto* window = qobject_cast<QWindow*>(parent())) {
        window->showMinimized();
    }
}

void HotkeyBridge::toggleMaximizeWindow()
{
    auto* window = qobject_cast<QWindow*>(parent());
    if (!window) {
        return;
    }
    if (window->windowStates() & Qt::WindowMaximized) {
        window->showNormal();
    } else {
        window->showMaximized();
    }
}

void HotkeyBridge::closeWindow()
{
    if (auto* window = qobject_cast<QWindow*>(parent())) {
        window->close();
    }
}

QString HotkeyBridge::loadOperationHistory() const
{
    const QString path = operationHistoryFilePath();
    if (path.isEmpty()) {
        return QStringLiteral("[]");
    }

    QFile file(path);
    if (!file.open(QIODevice::ReadOnly)) {
        qInfo().noquote() << "[history] no file yet";
        return QStringLiteral("[]");
    }

    const QByteArray data = file.readAll();
    const QJsonDocument document = QJsonDocument::fromJson(data);
    const bool valid = document.isArray();
    qInfo().noquote() << "[history] loaded entries="
                      << (valid ? document.array().size() : 0)
                      << "valid=" << valid;
    return valid ? QString::fromUtf8(data) : QStringLiteral("[]");
}

bool HotkeyBridge::saveOperationHistory(const QString& json)
{
    const QString path = operationHistoryFilePath();
    if (path.isEmpty()) {
        return false;
    }

    const QJsonDocument document = QJsonDocument::fromJson(json.toUtf8());
    if (!document.isArray()) {
        return false;
    }

    QSaveFile file(path);
    if (!file.open(QIODevice::WriteOnly)) {
        return false;
    }
    file.write(document.toJson(QJsonDocument::Compact));
    return file.commit();
}

QVariantMap HotkeyBridge::startupState()
{
    QString stored;
    const bool enabled = startupEntryEnabled(&stored);
    qInfo().noquote() << "[startup] state enabled=" << enabled
                      << "stored=" << stored;
    QVariantMap value = result(true);
    value.insert(QStringLiteral("enabled"), enabled);
    value.insert(QStringLiteral("command"), startupEntryCommand());
    value.insert(QStringLiteral("storedCommand"), stored);
    return value;
}

QVariantMap HotkeyBridge::setStartupEnabled(bool enabled)
{
    if (startupEntryCommand().isEmpty()) {
        QVariantMap value =
            result(false, QStringLiteral("无法确定程序路径，开机启动未修改。"));
        value.insert(QStringLiteral("enabled"), !enabled);
        return value;
    }

    QString error;
    if (!writeStartupEntry(enabled, &error)) {
        QVariantMap value = result(false, error);
        value.insert(QStringLiteral("enabled"), startupEntryEnabled());
        return value;
    }

    const bool actual = startupEntryEnabled();
    QVariantMap value = result(
        actual == enabled,
        actual == enabled ? QString() : QStringLiteral("开机启动设置未生效。"));
    value.insert(QStringLiteral("enabled"), actual);
    qInfo().noquote() << "[startup] set requested=" << enabled
                      << "actual=" << actual << "error=" << value.value("error").toString();
    return value;
}

QVariantMap HotkeyBridge::loadSettings() const
{
    QVariantMap value = result(true);
    QVariantMap settings;
    const QString path = appDataFilePath(QStringLiteral("settings.json"));
    if (!path.isEmpty()) {
        QFile file(path);
        if (file.open(QIODevice::ReadOnly)) {
            const QJsonDocument document = QJsonDocument::fromJson(file.readAll());
            if (document.isObject()) {
                settings = document.object().toVariantMap();
            }
        }
    }
    value.insert(QStringLiteral("exists"), !settings.isEmpty());
    value.insert(QStringLiteral("settings"), settings);
    qInfo().noquote() << "[settings] load exists=" << !settings.isEmpty()
                      << "keys=" << settings.keys().join(',');
    return value;
}

QVariantMap HotkeyBridge::saveSettings(const QString& json)
{
    const QJsonDocument document = QJsonDocument::fromJson(json.toUtf8());
    if (!document.isObject()) {
        return result(false, QStringLiteral("设置内容格式无效。"));
    }

    const QString path = appDataFilePath(QStringLiteral("settings.json"));
    if (path.isEmpty()) {
        return result(false, QStringLiteral("无法定位设置文件目录。"));
    }

    QSaveFile file(path);
    if (!file.open(QIODevice::WriteOnly)) {
        return result(false, QStringLiteral("无法写入设置文件。"));
    }
    file.write(document.toJson(QJsonDocument::Compact));
    if (!file.commit()) {
        return result(false, QStringLiteral("设置文件保存失败。"));
    }
    qInfo().noquote() << "[settings] saved keys="
                      << document.object().keys().join(',');
    return result(true);
}

QVariantMap HotkeyBridge::appInfo()
{
    QVariantMap value = result(true);
    value.insert(QStringLiteral("version"), QCoreApplication::applicationVersion());
    QString architecture = QSysInfo::currentCpuArchitecture();
    if (architecture == QStringLiteral("x86_64")) {
        architecture = QStringLiteral("x64");
    }
    value.insert(QStringLiteral("arch"), architecture);
    value.insert(QStringLiteral("osLabel"), windowsVersionLabel());
    value.insert(QStringLiteral("windowsBuild"), windowsBuildNumber());
    value.insert(QStringLiteral("elevated"), isElevatedProcess());
    const HotkeyServiceStatus status =
        service_ ? service_->lastStatus() : HotkeyServiceStatus::DriverUnavailable;
    value.insert(QStringLiteral("backend"), hotkeyServiceStatusCode(status));
    value.insert(
        QStringLiteral("backendLabel"),
        scanned_ ? backendLabel(status) : QStringLiteral("待检测"));
    value.insert(QStringLiteral("scanned"), scanned_);
    qInfo().noquote() << "[appinfo] version=" << value.value("version").toString()
                      << "os=" << value.value("osLabel").toString()
                      << "backend=" << value.value("backend").toString()
                      << "elevated=" << value.value("elevated").toBool();
    return value;
}

void HotkeyBridge::setWindowTheme(bool dark)
{
    if (auto* view = qobject_cast<QQuickView*>(parent())) {
        view->setColor(dark ? QColor(0x0B, 0x0F, 0x12) : QColor(0xFF, 0xFF, 0xFF));
    }
#ifdef _WIN32
    if (auto* window = qobject_cast<QWindow*>(parent())) {
        const HWND hwnd = reinterpret_cast<HWND>(window->winId());
        const COLORREF border = static_cast<COLORREF>(0xFFFFFFFE);
        DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, &border, sizeof(border));
        const BOOL darkMode = dark ? TRUE : FALSE;
        DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, &darkMode, sizeof(darkMode));
    }
#endif
}

} // namespace HotKeyHub

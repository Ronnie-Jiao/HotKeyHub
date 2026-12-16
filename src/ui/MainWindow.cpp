#include "MainWindow.h"

#include "HotkeyBridge.h"

#include <QColor>
#include <QCoreApplication>
#include <QDebug>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QFileSystemWatcher>
#include <QGuiApplication>
#include <QIODevice>
#include <QQuickItem>
#include <QQmlEngine>
#include <QQmlContext>
#include <QStyleHints>
#include <QTimer>
#include <QUrl>
#include <QVariant>

namespace HotKeyHub {

namespace {

constexpr int kInitialLoadDelayMs = 1000;
constexpr int kReloadDebounceMs = 250;

QStringList watchedExtensions()
{
    return {QStringLiteral("html"), QStringLiteral("js"),
            QStringLiteral("css"), QStringLiteral("png"),
            QStringLiteral("svg"), QStringLiteral("json")};
}

QStringList watchedPatterns()
{
    QStringList patterns;
    const QStringList extensions = watchedExtensions();
    patterns.reserve(extensions.size());
    for (const QString& extension : extensions) {
        patterns.append(QStringLiteral("*.") + extension);
    }
    return patterns;
}

// Interface files live next to the executable. Setting HOTKEYHUB_CLIENT_DIR
// points the client at the source tree instead, which turns the window into a
// live preview: edits are picked up without rebuilding or restarting.
QString resolveClientDirectory()
{
    const QString override =
        qEnvironmentVariable("HOTKEYHUB_CLIENT_DIR").trimmed();
    if (!override.isEmpty()) {
        const QString candidate = QDir::fromNativeSeparators(override);
        if (QFile::exists(QDir(candidate).filePath(QStringLiteral("index.html")))) {
            return candidate;
        }
        qWarning() << "HOTKEYHUB_CLIENT_DIR ignored, no index.html in" << candidate;
    }
    return QDir(QCoreApplication::applicationDirPath())
        .filePath(QStringLiteral("client"));
}

} // namespace

MainWindow::MainWindow(
    std::unique_ptr<HotkeyService> service,
    QWindow* parent)
    : QQuickView(parent),
      service_(std::move(service))
{
    bridge_ = std::make_unique<HotkeyBridge>(service_.get(), this);
    updateChecker_ = std::make_unique<UpdateChecker>(
        QCoreApplication::applicationVersion(), this);
    // 侧栏已有品牌名，标题栏不再重复显示；零宽空格可避免 Qt 用应用名回填。
    setTitle(QStringLiteral("\u200B"));
    // 自绘无边框窗口：按无边框窗口处理，Qt 不再扣掉系统缩放边框的宽度，
    // 否则用户拖动缩放后页面会比客户区小一圈，右侧和底部露出黑边。
    setFlags(Qt::Window | Qt::FramelessWindowHint);
    setMinimumSize(QSize(980, 620));
    setResizeMode(QQuickView::SizeRootObjectToView);
    const bool systemDark =
        QGuiApplication::styleHints()->colorScheme() == Qt::ColorScheme::Dark;
    setColor(systemDark ? QColor(0x0B, 0x0F, 0x12) : QColor(Qt::white));
    buildUi();
}

void MainWindow::buildUi()
{
    clientDirectory_ = resolveClientDirectory();
    clientBaseUrl_ = QUrl::fromLocalFile(clientDirectory_ + QDir::separator());
    qInfo() << "[client] interface directory:" << clientDirectory_;

    engine()->addImportPath(
        QDir(QCoreApplication::applicationDirPath()).filePath(QStringLiteral("qml")));
    engine()->rootContext()->setContextProperty(QStringLiteral("hotkeyBridge"), bridge_.get());
    engine()->rootContext()->setContextProperty(
        QStringLiteral("updateChecker"), updateChecker_.get());
    setSource(QUrl(QStringLiteral("qrc:/ClientHost.qml")));

    if (status() == QQuickView::Error) {
        return;
    }

    QTimer::singleShot(kInitialLoadDelayMs, this, [this] {
        QQuickItem* host = rootObject();
        if (!host) {
            return;
        }

        host->setProperty("htmlBaseUrl", QVariant::fromValue(clientBaseUrl_));
        pageReady_ = true;
        loadClientInterface();
        watchClientDirectory(true);
    });
}

void MainWindow::loadClientInterface()
{
    QQuickItem* host = rootObject();
    if (!host) {
        return;
    }

    QFile indexFile(QDir(clientDirectory_).filePath(QStringLiteral("index.html")));
    if (!indexFile.open(QIODevice::ReadOnly)) {
        qWarning() << "cannot read client interface at" << clientDirectory_;
        return;
    }

    QString html = QString::fromUtf8(indexFile.readAll());
    indexFile.close();
    html.replace(
        QStringLiteral("<head>"),
        QStringLiteral(
            "<head><script src=\"qrc:///qtwebchannel/qwebchannel.js\"></script>"
            "<script>document.documentElement.classList.add('native-client');</script>"));
    applyHtml(html);
}

void MainWindow::applyHtml(const QString& html)
{
    QQuickItem* host = rootObject();
    if (!host) {
        return;
    }

    if (host->property("htmlSource").toString() == html) {
        qInfo() << "[client] html unchanged, reloading page";
        QMetaObject::invokeMethod(host, "reloadPage");
        return;
    }
    qInfo() << "[client] loading new html," << html.size() << "chars";

    host->setProperty("htmlSource", html);
}

void MainWindow::watchClientDirectory(bool enable)
{
    if (!enable) {
        return;
    }

    if (!watcher_) {
        watcher_ = new QFileSystemWatcher(this);
        reloadTimer_ = new QTimer(this);
        reloadTimer_->setSingleShot(true);
        reloadTimer_->setInterval(kReloadDebounceMs);

        connect(watcher_, &QFileSystemWatcher::fileChanged, this,
                [this](const QString&) {
                    if (pageReady_) {
                        reloadTimer_->start();
                    }
                });
        connect(watcher_, &QFileSystemWatcher::directoryChanged, this,
                [this](const QString&) {
                    if (pageReady_) {
                        reloadTimer_->start();
                    }
                });
        connect(reloadTimer_, &QTimer::timeout, this, [this] {
            qInfo() << "[client] interface changed, reloading";
            loadClientInterface();
            // Editors that write via rename drop the watch, so rebuild it.
            watchClientDirectory(true);
        });
    }

    const QStringList watched = watcher_->files();
    if (!watched.isEmpty()) {
        watcher_->removePaths(watched);
    }
    const QStringList watchedDirs = watcher_->directories();
    if (!watchedDirs.isEmpty()) {
        watcher_->removePaths(watchedDirs);
    }

    watcher_->addPath(clientDirectory_);

    const QFileInfoList entries = QDir(clientDirectory_).entryInfoList(
        watchedPatterns(), QDir::Files | QDir::NoDotAndDotDot);
    QStringList files;
    files.reserve(entries.size());
    for (const QFileInfo& entry : entries) {
        files.append(entry.absoluteFilePath());
    }
    if (!files.isEmpty()) {
        watcher_->addPaths(files);
    }
    qInfo() << "[client] watching" << files.size() << "files in" << clientDirectory_;
}

} // namespace HotKeyHub

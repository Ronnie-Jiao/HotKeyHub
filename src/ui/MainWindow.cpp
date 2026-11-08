#include "MainWindow.h"

#include "HotkeyBridge.h"

#include <QCoreApplication>
#include <QDir>
#include <QFile>
#include <QIODevice>
#include <QQuickItem>
#include <QQmlEngine>
#include <QQmlContext>
#include <QTimer>
#include <QUrl>
#include <QVariant>

namespace HotKeyHub {

MainWindow::MainWindow(
    std::unique_ptr<HotkeyService> service,
    QWindow* parent)
    : QQuickView(parent),
      service_(std::move(service))
{
    bridge_ = std::make_unique<HotkeyBridge>(service_.get(), this);
    updateChecker_ = std::make_unique<UpdateChecker>(
        QCoreApplication::applicationVersion(), this);
    setTitle(QString());
    setMinimumSize(QSize(1024, 680));
    setResizeMode(QQuickView::SizeRootObjectToView);
    setColor(Qt::white);
    buildUi();
}

void MainWindow::buildUi()
{
    const QString clientDirectory = QDir(
        QCoreApplication::applicationDirPath()).filePath(QStringLiteral("client"));
    const QString indexPath = QDir(clientDirectory).filePath(QStringLiteral("index.html"));

    QFile indexFile(indexPath);
    if (!indexFile.open(QIODevice::ReadOnly)) {
        return;
    }

    QString html = QString::fromUtf8(indexFile.readAll());
    indexFile.close();
    html.replace(
        QStringLiteral("<head>"),
        QStringLiteral(
            "<head><script src=\"qrc:///qtwebchannel/qwebchannel.js\"></script>"
            "<script>document.documentElement.classList.add('native-client');</script>"));

    engine()->addImportPath(
        QDir(QCoreApplication::applicationDirPath()).filePath(QStringLiteral("qml")));
    engine()->rootContext()->setContextProperty(QStringLiteral("hotkeyBridge"), bridge_.get());
    engine()->rootContext()->setContextProperty(
        QStringLiteral("updateChecker"), updateChecker_.get());
    setSource(QUrl(QStringLiteral("qrc:/ClientHost.qml")));

    if (status() == QQuickView::Error) {
        return;
    }

    const QUrl baseUrl = QUrl::fromLocalFile(clientDirectory + QDir::separator());
    QTimer::singleShot(1000, this, [this, html, baseUrl] {
        QQuickItem* host = rootObject();
        if (!host) {
            return;
        }

        host->setProperty("htmlBaseUrl", QVariant::fromValue(baseUrl));
        host->setProperty("htmlSource", html);
    });
}

} // namespace HotKeyHub

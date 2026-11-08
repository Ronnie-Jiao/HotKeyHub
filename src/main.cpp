#include <QApplication>
#include <QCoreApplication>
#include <QIcon>
#include <QtWebEngineQuick/qtwebenginequickglobal.h>

#include "platform/windows/WindowsHotkeyService.h"
#include "ui/MainWindow.h"

int main(int argc, char* argv[])
{
    QCoreApplication::setAttribute(Qt::AA_ShareOpenGLContexts);
    QtWebEngineQuick::initialize();
    QApplication app(argc, argv);
    QApplication::setApplicationName("HotKeyHub");
    QApplication::setApplicationDisplayName(QStringLiteral("热键管家 HotKeyHub"));
    QApplication::setOrganizationName("HotKeyHub");
    QApplication::setApplicationVersion(QStringLiteral(HOTKEYHUB_VERSION));
    app.setWindowIcon(QIcon(QStringLiteral(":/app_icon.ico")));

    auto service = std::make_unique<HotKeyHub::WindowsHotkeyService>();

    HotKeyHub::MainWindow window(std::move(service));
    window.resize(1867, 1133);
    window.show();

    return app.exec();
}

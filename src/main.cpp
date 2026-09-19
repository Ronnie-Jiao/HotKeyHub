#include <QApplication>

#include "platform/windows/WindowsHotkeyService.h"
#include "ui/MainWindow.h"

int main(int argc, char* argv[])
{
    QApplication app(argc, argv);
    QApplication::setApplicationName("HotKeyHub");
    QApplication::setApplicationDisplayName(QStringLiteral("热键管家 HotKeyHub"));
    QApplication::setOrganizationName("HotKeyHub");

    auto service = std::make_unique<HotKeyHub::WindowsHotkeyService>();

    HotKeyHub::MainWindow window(std::move(service));
    window.resize(1120, 680);
    window.show();

    return app.exec();
}

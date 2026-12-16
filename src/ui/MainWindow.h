#pragma once

#include <QQuickView>
#include <QString>
#include <QUrl>
#include <memory>

#include "core/HotkeyService.h"
#include "HotkeyBridge.h"
#include "UpdateChecker.h"

class QFileSystemWatcher;
class QTimer;

namespace HotKeyHub {

class MainWindow final : public QQuickView {
public:
    explicit MainWindow(std::unique_ptr<HotkeyService> service, QWindow* parent = nullptr);

private:
    void buildUi();
    void loadClientInterface();
    void watchClientDirectory(bool enable);
    void applyHtml(const QString& html);

    std::unique_ptr<HotkeyService> service_;
    std::unique_ptr<HotkeyBridge> bridge_;
    std::unique_ptr<UpdateChecker> updateChecker_;

    QString clientDirectory_;
    QUrl clientBaseUrl_;
    QFileSystemWatcher* watcher_ = nullptr;
    QTimer* reloadTimer_ = nullptr;
    bool pageReady_ = false;
};

} // namespace HotKeyHub

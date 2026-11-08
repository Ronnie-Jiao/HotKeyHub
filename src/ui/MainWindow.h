#pragma once

#include <QQuickView>
#include <memory>

#include "core/HotkeyService.h"
#include "HotkeyBridge.h"
#include "UpdateChecker.h"

namespace HotKeyHub {

class MainWindow final : public QQuickView {
public:
    explicit MainWindow(std::unique_ptr<HotkeyService> service, QWindow* parent = nullptr);

private:
    void buildUi();

    std::unique_ptr<HotkeyService> service_;
    std::unique_ptr<HotkeyBridge> bridge_;
    std::unique_ptr<UpdateChecker> updateChecker_;
};

} // namespace HotKeyHub

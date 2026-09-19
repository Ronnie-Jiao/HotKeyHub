#pragma once

#include <QMainWindow>
#include <QVector>

#include <memory>

#include "core/HotkeyItem.h"
#include "core/HotkeyService.h"

class QLabel;
class QLineEdit;
class QPushButton;
class QTableWidget;

namespace HotKeyHub {

class MainWindow final : public QMainWindow {
public:
    explicit MainWindow(std::unique_ptr<HotkeyService> service, QWidget* parent = nullptr);

private:
    void buildUi();
    void refreshHotkeys();
    void applyFilter(const QString& text);
    void releaseSelected();
    void openSelectedLocation();
    void copySelectedPath();
    int selectedSourceRow() const;

    std::unique_ptr<HotkeyService> service_;
    QVector<HotkeyItem> items_;

    QLineEdit* searchEdit_ = nullptr;
    QPushButton* refreshButton_ = nullptr;
    QPushButton* releaseButton_ = nullptr;
    QPushButton* openLocationButton_ = nullptr;
    QPushButton* copyPathButton_ = nullptr;
    QTableWidget* table_ = nullptr;
    QLabel* statusLabel_ = nullptr;
};

} // namespace HotKeyHub

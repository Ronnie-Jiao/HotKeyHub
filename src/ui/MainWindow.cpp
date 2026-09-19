#include "MainWindow.h"

#include <QApplication>
#include <QClipboard>
#include <QDesktopServices>
#include <QFileInfo>
#include <QHeaderView>
#include <QLabel>
#include <QLineEdit>
#include <QMessageBox>
#include <QPushButton>
#include <QTableWidget>
#include <QTableWidgetItem>
#include <QTimer>
#include <QUrl>
#include <QVBoxLayout>
#include <QHBoxLayout>
#include <QWidget>

namespace HotKeyHub {

namespace {

QString pidTidText(const HotkeyItem& item)
{
    return QStringLiteral("%1 / %2").arg(item.pid).arg(item.tid);
}

} // namespace

MainWindow::MainWindow(
    std::unique_ptr<HotkeyService> service,
    QWidget* parent)
    : QMainWindow(parent),
      service_(std::move(service))
{
    setWindowTitle(QStringLiteral("热键管家 · HotKeyHub"));
    buildUi();

    QTimer::singleShot(0, this, [this] {
        refreshHotkeys();
    });
}

void MainWindow::buildUi()
{
    auto* root = new QWidget(this);
    auto* layout = new QVBoxLayout(root);
    layout->setContentsMargins(20, 18, 20, 18);
    layout->setSpacing(12);

    auto* title = new QLabel(QStringLiteral("热键管家  HotKeyHub"), root);
    QFont titleFont = title->font();
    titleFont.setPointSize(titleFont.pointSize() + 6);
    titleFont.setBold(true);
    title->setFont(titleFont);

    auto* subtitle = new QLabel(
        QStringLiteral("找到是谁占用了快捷键，并把快捷键还给你。"),
        root);
    subtitle->setStyleSheet(QStringLiteral("color: #666;"));

    auto* toolbar = new QHBoxLayout();
    searchEdit_ = new QLineEdit(root);
    searchEdit_->setPlaceholderText(
        QStringLiteral("搜索热键、应用、窗口标题或程序路径…"));
    searchEdit_->setClearButtonEnabled(true);

    refreshButton_ = new QPushButton(QStringLiteral("刷新"), root);

    toolbar->addWidget(searchEdit_, 1);
    toolbar->addWidget(refreshButton_);

    table_ = new QTableWidget(root);
    table_->setColumnCount(5);
    table_->setHorizontalHeaderLabels({
        QStringLiteral("快捷键"),
        QStringLiteral("应用"),
        QStringLiteral("PID / TID"),
        QStringLiteral("窗口"),
        QStringLiteral("程序路径"),
    });
    table_->setSelectionBehavior(QAbstractItemView::SelectRows);
    table_->setSelectionMode(QAbstractItemView::SingleSelection);
    table_->setEditTriggers(QAbstractItemView::NoEditTriggers);
    table_->setAlternatingRowColors(true);
    table_->verticalHeader()->setVisible(false);
    table_->horizontalHeader()->setStretchLastSection(true);
    table_->horizontalHeader()->setSectionResizeMode(0, QHeaderView::ResizeToContents);
    table_->horizontalHeader()->setSectionResizeMode(1, QHeaderView::ResizeToContents);
    table_->horizontalHeader()->setSectionResizeMode(2, QHeaderView::ResizeToContents);
    table_->horizontalHeader()->setSectionResizeMode(3, QHeaderView::Interactive);

    auto* actions = new QHBoxLayout();
    statusLabel_ = new QLabel(root);
    statusLabel_->setText(QStringLiteral("准备扫描…"));

    releaseButton_ = new QPushButton(QStringLiteral("释放热键"), root);
    openLocationButton_ = new QPushButton(QStringLiteral("打开位置"), root);
    copyPathButton_ = new QPushButton(QStringLiteral("复制路径"), root);

    actions->addWidget(statusLabel_, 1);
    actions->addWidget(copyPathButton_);
    actions->addWidget(openLocationButton_);
    actions->addWidget(releaseButton_);

    layout->addWidget(title);
    layout->addWidget(subtitle);
    layout->addLayout(toolbar);
    layout->addWidget(table_, 1);
    layout->addLayout(actions);

    setCentralWidget(root);

    connect(refreshButton_, &QPushButton::clicked, this, [this] {
        refreshHotkeys();
    });
    connect(searchEdit_, &QLineEdit::textChanged, this, [this](const QString& text) {
        applyFilter(text);
    });
    connect(releaseButton_, &QPushButton::clicked, this, [this] {
        releaseSelected();
    });
    connect(openLocationButton_, &QPushButton::clicked, this, [this] {
        openSelectedLocation();
    });
    connect(copyPathButton_, &QPushButton::clicked, this, [this] {
        copySelectedPath();
    });
}

void MainWindow::refreshHotkeys()
{
    statusLabel_->setText(QStringLiteral("正在扫描系统热键…"));
    QApplication::processEvents();

    QString error;
    const QList<HotkeyItem> scanned = service_->scan(&error);
    items_ = QVector<HotkeyItem>(scanned.cbegin(), scanned.cend());

    table_->setRowCount(items_.size());

    for (int row = 0; row < items_.size(); ++row) {
        const auto& item = items_.at(row);

        table_->setItem(row, 0, new QTableWidgetItem(item.hotkey));
        table_->setItem(row, 1, new QTableWidgetItem(item.processName));
        table_->setItem(row, 2, new QTableWidgetItem(pidTidText(item)));
        table_->setItem(row, 3, new QTableWidgetItem(item.windowTitle));
        table_->setItem(row, 4, new QTableWidgetItem(item.processPath));
    }

    applyFilter(searchEdit_->text());

    if (!error.isEmpty()) {
        statusLabel_->setText(error);
    } else {
        statusLabel_->setText(QStringLiteral("已发现 %1 个系统热键").arg(items_.size()));
    }
}

void MainWindow::applyFilter(const QString& text)
{
    const QString needle = text.trimmed();

    for (int row = 0; row < table_->rowCount(); ++row) {
        bool matches = needle.isEmpty();

        if (!matches) {
            const auto& item = items_.at(row);
            const QString searchable = QStringLiteral("%1\n%2\n%3\n%4\n%5")
                .arg(item.hotkey)
                .arg(item.processName)
                .arg(item.windowTitle)
                .arg(item.processPath)
                .arg(pidTidText(item));

            matches = searchable.contains(needle, Qt::CaseInsensitive);
        }

        table_->setRowHidden(row, !matches);
    }
}

int MainWindow::selectedSourceRow() const
{
    const auto selection = table_->selectionModel()->selectedRows();
    if (selection.isEmpty()) {
        return -1;
    }
    return selection.first().row();
}

void MainWindow::releaseSelected()
{
    const int row = selectedSourceRow();
    if (row < 0 || row >= items_.size()) {
        QMessageBox::information(
            this,
            QStringLiteral("释放热键"),
            QStringLiteral("请先选择一个热键。"));
        return;
    }

    const HotkeyItem item = items_.at(row);

    const auto answer = QMessageBox::question(
        this,
        QStringLiteral("确认释放"),
        QStringLiteral(
            "确定要释放 “%1” 吗？\n\n应用：%2\n\n"
            "注意：对应程序重新启动后，可能会再次注册这个热键。")
            .arg(item.hotkey, item.processName));

    if (answer != QMessageBox::Yes) {
        return;
    }

    QString error;
    if (!service_->release(item, &error)) {
        QMessageBox::warning(
            this,
            QStringLiteral("释放失败"),
            error.isEmpty() ? QStringLiteral("无法释放该热键。") : error);
        return;
    }

    refreshHotkeys();
}

void MainWindow::openSelectedLocation()
{
    const int row = selectedSourceRow();
    if (row < 0 || row >= items_.size()) {
        return;
    }

    const QFileInfo file(items_.at(row).processPath);
    if (!file.exists()) {
        QMessageBox::information(
            this,
            QStringLiteral("打开位置"),
            QStringLiteral("程序路径不存在或当前无法访问。"));
        return;
    }

    QDesktopServices::openUrl(QUrl::fromLocalFile(file.absolutePath()));
}

void MainWindow::copySelectedPath()
{
    const int row = selectedSourceRow();
    if (row < 0 || row >= items_.size()) {
        return;
    }

    QApplication::clipboard()->setText(items_.at(row).processPath);
    statusLabel_->setText(QStringLiteral("已复制程序路径"));
}

} // namespace HotKeyHub

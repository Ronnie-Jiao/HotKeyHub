#include <QApplication>
#include <QColor>
#include <QCoreApplication>
#include <QDateTime>
#include <QFile>
#include <QGuiApplication>
#include <QIcon>
#include <QImage>
#include <QLocalServer>
#include <QLocalSocket>
#include <QMessageLogContext>
#include <QPainter>
#include <QScreen>
#include <QSettings>
#include <QStyleHints>
#include <QtGlobal>
#include <QtWebEngineQuick/qtwebenginequickglobal.h>

#include <cstring>
#include <memory>

#ifdef _WIN32
#include <Windows.h>
#include <dwmapi.h>
#include <windowsx.h>
#endif

#include "platform/windows/WindowsHotkeyService.h"
#include "ui/MainWindow.h"

namespace {

// GUI builds have no console, so HOTKEYHUB_DEV_LOG=<file> mirrors every log
// message to a file. Used when checking why the live preview does or does not
// pick up an interface change.
void installDevLogHandler()
{
    const QString path = qEnvironmentVariable("HOTKEYHUB_DEV_LOG").trimmed();
    if (path.isEmpty()) {
        return;
    }

    static const QString logPath = path;
    qInstallMessageHandler([](QtMsgType type, const QMessageLogContext&, const QString& message) {
        const char* level = "info";
        switch (type) {
        case QtDebugMsg: level = "debug"; break;
        case QtInfoMsg: level = "info"; break;
        case QtWarningMsg: level = "warn"; break;
        case QtCriticalMsg: level = "error"; break;
        case QtFatalMsg: level = "fatal"; break;
        }
        QFile file(logPath);
        if (file.open(QIODevice::WriteOnly | QIODevice::Append | QIODevice::Text)) {
            const QString line = QStringLiteral("%1 [%2] %3\n")
                .arg(QDateTime::currentDateTime().toString(Qt::ISODateWithMs),
                     QString::fromLatin1(level), message);
            file.write(line.toUtf8());
        }
    });
}

} // namespace

#ifdef _WIN32
namespace {

// 去掉标题栏后，Windows 仍按可调整边框给窗口留一圈不可见的缩放边，
// DWM 阴影会从这条缝里透出来，看起来就是窗口顶部一条灰边。这里接管
// WM_NCCALCSIZE 让客户区铺满整个窗口，再用 WM_NCHITTEST 自己划出缩放边。
WNDPROC g_previousWndProc = nullptr;
HBRUSH g_windowBackgroundBrush = nullptr;
COLORREF g_windowBackgroundColor = RGB(255, 255, 255);
bool g_windowResizing = false;
bool g_windowInMoveLoop = false;
bool g_windowRegionSuspended = false;

// Qt 的窗口类默认没有背景刷，拖拽放大时新露出的区域会先被系统涂成黑色。
// 把窗口类背景刷改成当前界面底色，并直接处理 WM_ERASEBKGND，避免黑边。
void applyWindowBackground(HWND hwnd, bool dark)
{
    const COLORREF color = dark ? RGB(11, 15, 18) : RGB(255, 255, 255);
    if (g_windowBackgroundBrush && color == g_windowBackgroundColor) {
        return;
    }

    HBRUSH brush = CreateSolidBrush(color);
    if (!brush) {
        return;
    }
    HBRUSH previous = reinterpret_cast<HBRUSH>(
        SetClassLongPtrW(hwnd, GCLP_HBRBACKGROUND, reinterpret_cast<LONG_PTR>(brush)));
    if (previous == g_windowBackgroundBrush && g_windowBackgroundBrush) {
        DeleteObject(g_windowBackgroundBrush);
    }
    g_windowBackgroundBrush = brush;
    g_windowBackgroundColor = color;
}

int resizeFrameThickness(HWND hwnd)
{
    const UINT dpi = GetDpiForWindow(hwnd);
    return GetSystemMetricsForDpi(SM_CXSIZEFRAME, dpi)
        + GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi);
}

// Windows 11 的 DWM 圆角偏好对自绘无边框窗口并不总是生效，再用窗口区域
// 裁出圆角，保证普通窗口四角一定和界面背景分离；最大化时恢复矩形区域。
void applyRoundedWindowRegion(HWND hwnd)
{
    if (IsIconic(hwnd) || IsZoomed(hwnd)) {
        SetWindowRgn(hwnd, nullptr, TRUE);
        return;
    }

    RECT rect{};
    if (!GetWindowRect(hwnd, &rect)) {
        return;
    }

    const int width = rect.right - rect.left;
    const int height = rect.bottom - rect.top;
    if (width <= 0 || height <= 0) {
        return;
    }

    const int radius = MulDiv(12, static_cast<int>(GetDpiForWindow(hwnd)), 96);
    HRGN region = CreateRoundRectRgn(
        0, 0, width + 1, height + 1, radius * 2, radius * 2);
    if (!region) {
        return;
    }
    if (!SetWindowRgn(hwnd, region, TRUE)) {
        DeleteObject(region);
    }
}

// 主窗口用窗口区域裁了圆角，窗口外沿没有可用的系统投影；这里再用一个
// 逐像素透明的分层窗口，在主窗口后面画一圈柔和的投影，并跟随主窗口
// 移动、缩放和显示状态。
HWND g_shadowWindow = nullptr;
int g_shadowWidth = 0;
int g_shadowHeight = 0;
int g_shadowDpi = 0;

QImage renderWindowShadow(int width, int height, int dpi)
{
    const int margin = MulDiv(32, dpi, 96);
    const int offset = MulDiv(8, dpi, 96);
    const int radius = MulDiv(12, dpi, 96);

    QImage image(width + margin * 2, height + margin * 2 + offset,
                 QImage::Format_ARGB32_Premultiplied);
    image.fill(Qt::transparent);

    QPainter painter(&image);
    painter.setRenderHint(QPainter::Antialiasing, true);
    painter.setPen(Qt::NoPen);

    const QRectF card(margin, margin, width, height);
    const int steps = 24;
    for (int step = steps; step >= 1; --step) {
        const qreal spread = margin * step / steps;
        const QRectF shadow =
            card.adjusted(-spread, -spread + offset, spread, spread + offset);
        painter.setBrush(QColor(0, 0, 0, 2));
        painter.drawRoundedRect(shadow, radius + spread, radius + spread);
    }
    return image;
}

LRESULT CALLBACK shadowWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    switch (message) {
    case WM_NCHITTEST:
        return HTTRANSPARENT;
    case WM_MOUSEACTIVATE:
        return MA_NOACTIVATE;
    default:
        break;
    }
    return DefWindowProcW(hwnd, message, wParam, lParam);
}

bool ensureShadowWindow()
{
    if (g_shadowWindow) {
        return true;
    }

    static const wchar_t kClassName[] = L"HotKeyHubShadowWindow";
    WNDCLASSEXW windowClass{};
    windowClass.cbSize = sizeof(windowClass);
    windowClass.lpfnWndProc = shadowWindowProc;
    windowClass.hInstance = GetModuleHandleW(nullptr);
    windowClass.lpszClassName = kClassName;
    RegisterClassExW(&windowClass);

    g_shadowWindow = CreateWindowExW(
        WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW,
        kClassName, L"", WS_POPUP, 0, 0, 0, 0,
        nullptr, nullptr, windowClass.hInstance, nullptr);
    if (!g_shadowWindow) {
        qWarning() << "[shadow] CreateWindowEx failed, error:" << GetLastError();
    }
    return g_shadowWindow != nullptr;
}

void updateWindowShadow(HWND hwnd)
{
    if (!hwnd) {
        return;
    }
    if (!IsWindowVisible(hwnd) || IsIconic(hwnd) || IsZoomed(hwnd)) {
        if (g_shadowWindow) {
            ShowWindow(g_shadowWindow, SW_HIDE);
        }
        return;
    }

    RECT rect{};
    if (!GetWindowRect(hwnd, &rect)) {
        return;
    }
    const int width = rect.right - rect.left;
    const int height = rect.bottom - rect.top;
    if (width <= 0 || height <= 0) {
        return;
    }

    const int dpi = static_cast<int>(GetDpiForWindow(hwnd));
    const int margin = MulDiv(32, dpi, 96);
    const int offset = MulDiv(8, dpi, 96);
    const int shadowWidth = width + margin * 2;
    const int shadowHeight = height + margin * 2 + offset;

    if (!ensureShadowWindow()) {
        return;
    }

    const bool needsBitmap =
        g_shadowWidth != width || g_shadowHeight != height || g_shadowDpi != dpi;
    if (needsBitmap) {
        const QImage image = renderWindowShadow(width, height, dpi);
        HDC screen = GetDC(nullptr);
        HDC memory = screen ? CreateCompatibleDC(screen) : nullptr;
        if (!screen || !memory) {
            if (memory) {
                DeleteDC(memory);
            }
            if (screen) {
                ReleaseDC(nullptr, screen);
            }
            return;
        }

        BITMAPINFO info{};
        info.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        info.bmiHeader.biWidth = shadowWidth;
        info.bmiHeader.biHeight = -shadowHeight;
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        info.bmiHeader.biCompression = BI_RGB;

        void* bits = nullptr;
        HBITMAP bitmap = CreateDIBSection(
            screen, &info, DIB_RGB_COLORS, &bits, nullptr, 0);
        HGDIOBJ oldBitmap = bitmap ? SelectObject(memory, bitmap) : nullptr;
        if (!bitmap || !bits || !oldBitmap) {
            if (oldBitmap) {
                SelectObject(memory, oldBitmap);
            }
            if (bitmap) {
                DeleteObject(bitmap);
            }
            DeleteDC(memory);
            ReleaseDC(nullptr, screen);
            return;
        }

        const int stride = shadowWidth * 4;
        for (int row = 0; row < shadowHeight; ++row) {
            std::memcpy(
                static_cast<unsigned char*>(bits) + row * stride,
                image.constScanLine(row), static_cast<size_t>(stride));
        }

        POINT source{0, 0};
        SIZE size{shadowWidth, shadowHeight};
        POINT destination{rect.left - margin, rect.top - margin};
        BLENDFUNCTION blend{AC_SRC_OVER, 0, 255, AC_SRC_ALPHA};
        const BOOL updated = UpdateLayeredWindow(
            g_shadowWindow, screen, &destination, &size, memory, &source,
            0, &blend, ULW_ALPHA);

        SelectObject(memory, oldBitmap);
        DeleteObject(bitmap);
        DeleteDC(memory);
        ReleaseDC(nullptr, screen);

        if (!updated) {
            ShowWindow(g_shadowWindow, SW_HIDE);
            return;
        }
        g_shadowWidth = width;
        g_shadowHeight = height;
        g_shadowDpi = dpi;
    }

    // 把投影窗口压在主窗口下面；主窗口激活时也保持这个关系，不置顶。
    SetWindowPos(
        g_shadowWindow, hwnd, rect.left - margin, rect.top - margin,
        shadowWidth, shadowHeight,
        SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_SHOWWINDOW);
}

LRESULT CALLBACK hotKeyHubWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    if (!g_previousWndProc) {
        return DefWindowProcW(hwnd, message, wParam, lParam);
    }

    switch (message) {
    case WM_NCCALCSIZE:
        if (wParam == TRUE) {
            auto* params = reinterpret_cast<NCCALCSIZE_PARAMS*>(lParam);
            if (IsZoomed(hwnd)) {
                const int frame = resizeFrameThickness(hwnd);
                params->rgrc[0].left += frame;
                params->rgrc[0].right -= frame;
                params->rgrc[0].top += frame;
                params->rgrc[0].bottom -= frame;
            }
            return 0;
        }
        break;
    case WM_ERASEBKGND:
        if (g_windowInMoveLoop && !g_windowResizing) {
            // 拖动移动期间系统不应重涂底色：内容由 DWM 缓存的上一帧整体搬移，
            // 再填一次底色会在内容重绘前露出纯色，表现为拖动闪烁。缩放时保留填色避免新露出的区域发黑。
            return 1;
        }
        if (g_windowBackgroundBrush) {
            HDC dc = reinterpret_cast<HDC>(wParam);
            RECT client{};
            GetClientRect(hwnd, &client);
            FillRect(dc, &client, g_windowBackgroundBrush);
            return 1;
        }
        break;
    case WM_GETMINMAXINFO: {
        // 客户区铺满窗口后，系统默认把最大化窗口撑到整个显示器，会盖住任务栏。
        // 这里按工作区给出最大化尺寸，并补回边框厚度，交给上面的 NCCALCSIZE 扣掉。
        auto* info = reinterpret_cast<MINMAXINFO*>(lParam);
        MONITORINFO monitor{};
        monitor.cbSize = sizeof(monitor);
        if (GetMonitorInfoW(
                MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), &monitor)) {
            const int frame = resizeFrameThickness(hwnd);
            info->ptMaxPosition.x = monitor.rcWork.left - monitor.rcMonitor.left - frame;
            info->ptMaxPosition.y = monitor.rcWork.top - monitor.rcMonitor.top - frame;
            info->ptMaxSize.x = (monitor.rcWork.right - monitor.rcWork.left) + frame * 2;
            info->ptMaxSize.y = (monitor.rcWork.bottom - monitor.rcWork.top) + frame * 2;
        }
        return 0;
    }
    case WM_ENTERSIZEMOVE:
        // 进入系统拖动/缩放循环：投影窗口是分层窗口，位置更新总是慢主窗口
        // 一帧，拖动时会拖出一条黑色边并闪烁。整个循环内先藏起投影，退出
        // 后再按最终位置补画一次。
        g_windowInMoveLoop = true;
        if (!g_windowRegionSuspended) {
            // 移动时同样暂时去掉圆角窗口区域：非矩形区域跟随系统逐帧移动时
            // 边缘容易重绘闪烁；这里不立即重绘，避免拖动开始瞬间整窗闪一下。
            g_windowRegionSuspended = true;
            SetWindowRgn(hwnd, nullptr, FALSE);
        }
        if (g_shadowWindow) {
            ShowWindow(g_shadowWindow, SW_HIDE);
        }
        break;
    case WM_SIZING:
        if (!g_windowResizing) {
            // 拖拽缩放期间暂时去掉圆角区域：窗口区域跟不上每一帧尺寸时，
            // 会在新露出的边缘留下黑边。
            g_windowResizing = true;
            if (!g_windowRegionSuspended) {
                g_windowRegionSuspended = true;
                // 这里不立即重绘，避免开始拖拽的瞬间整窗闪一下。
                SetWindowRgn(hwnd, nullptr, FALSE);
            }
        }
        break;
    case WM_EXITSIZEMOVE: {
        const LRESULT result = CallWindowProcW(
            g_previousWndProc, hwnd, message, wParam, lParam);
        g_windowInMoveLoop = false;
        g_windowResizing = false;
        if (g_windowRegionSuspended) {
            g_windowRegionSuspended = false;
            applyRoundedWindowRegion(hwnd);
        }
        updateWindowShadow(hwnd);
        return result;
    }
    case WM_SIZE:
    case WM_DPICHANGED: {
        const LRESULT result = CallWindowProcW(
            g_previousWndProc, hwnd, message, wParam, lParam);
        if (!g_windowResizing && !g_windowInMoveLoop) {
            applyRoundedWindowRegion(hwnd);
            updateWindowShadow(hwnd);
        }
        return result;
    }
    case WM_MOVE:
    case WM_WINDOWPOSCHANGED:
    case WM_SHOWWINDOW:
    case WM_ACTIVATE: {
        const LRESULT result = CallWindowProcW(
            g_previousWndProc, hwnd, message, wParam, lParam);
        if (!g_windowResizing && !g_windowInMoveLoop) {
            updateWindowShadow(hwnd);
        }
        return result;
    }
    case WM_NCHITTEST: {
        const LRESULT hit = CallWindowProcW(
            g_previousWndProc, hwnd, message, wParam, lParam);
        if (hit != HTCLIENT || IsZoomed(hwnd)) {
            return hit;
        }
        POINT cursor{GET_X_LPARAM(lParam), GET_Y_LPARAM(lParam)};
        RECT rect{};
        GetWindowRect(hwnd, &rect);
        const int border = MulDiv(6, static_cast<int>(GetDpiForWindow(hwnd)), 96);
        const bool left = cursor.x < rect.left + border;
        const bool right = cursor.x >= rect.right - border;
        const bool top = cursor.y < rect.top + border;
        const bool bottom = cursor.y >= rect.bottom - border;
        if (top && left) return HTTOPLEFT;
        if (top && right) return HTTOPRIGHT;
        if (bottom && left) return HTBOTTOMLEFT;
        if (bottom && right) return HTBOTTOMRIGHT;
        if (left) return HTLEFT;
        if (right) return HTRIGHT;
        if (top) return HTTOP;
        if (bottom) return HTBOTTOM;
        return hit;
    }
    case WM_NCDESTROY:
        g_windowResizing = false;
        g_windowInMoveLoop = false;
        SetClassLongPtrW(hwnd, GCLP_HBRBACKGROUND, 0);
        if (g_windowBackgroundBrush) {
            DeleteObject(g_windowBackgroundBrush);
            g_windowBackgroundBrush = nullptr;
        }
        if (g_shadowWindow) {
            DestroyWindow(g_shadowWindow);
            g_shadowWindow = nullptr;
        }
        break;
    default:
        break;
    }

    return CallWindowProcW(g_previousWndProc, hwnd, message, wParam, lParam);
}

// The native caption is removed so the client can draw its own title bar and
// host the theme switch. WS_THICKFRAME stays, which keeps system resizing,
// snap, maximise and the DWM shadow/rounded corners.
void applyBorderlessWindowChrome(HWND hwnd, bool dark)
{
    LONG_PTR style = GetWindowLongPtrW(hwnd, GWL_STYLE);
    style &= ~static_cast<LONG_PTR>(WS_CAPTION);
    style |= WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU;
    SetWindowLongPtrW(hwnd, GWL_STYLE, style);

    if (!g_previousWndProc) {
        g_previousWndProc = reinterpret_cast<WNDPROC>(
            GetWindowLongPtrW(hwnd, GWLP_WNDPROC));
        SetWindowLongPtrW(
            hwnd, GWLP_WNDPROC, reinterpret_cast<LONG_PTR>(hotKeyHubWindowProc));
    }

    SetWindowPos(
        hwnd, nullptr, 0, 0, 0, 0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);

    // 无边框窗口不画外框线：DWMWA_COLOR_NONE 让 DWM 不再描边，窗口边缘直接和界面背景相接。
    const COLORREF border = static_cast<COLORREF>(0xFFFFFFFE);
    DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, &border, sizeof(border));
    // Windows 11：显式要求 DWM 使用圆角，避免无边框窗口被系统当成直角窗口。
    const DWORD cornerPreference = 2; // DWMWCP_ROUND
    DwmSetWindowAttribute(hwnd, 33, &cornerPreference, sizeof(cornerPreference)); // DWMWA_WINDOW_CORNER_PREFERENCE
    const BOOL darkMode = dark ? TRUE : FALSE;
    DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, &darkMode, sizeof(darkMode));
    applyWindowBackground(hwnd, dark);
    applyRoundedWindowRegion(hwnd);
    updateWindowShadow(hwnd);
}

} // namespace
#endif

int main(int argc, char* argv[])
{
    installDevLogHandler();
    // Qt 6 在 Windows 默认使用 D3D11 flip-model swapchain；拖拽缩放窗口时
    // 每一帧的呈现会明显卡顿。关闭 flip 后改用传统交换链，缩放更跟手。
    qputenv("QT_D3D_NO_FLIP", "1");
    QCoreApplication::setAttribute(Qt::AA_ShareOpenGLContexts);
    QtWebEngineQuick::initialize();
    QApplication app(argc, argv);
    QApplication::setApplicationName("HotKeyHub");
    // 标题栏由 MainWindow 控制，显示名留空避免被拼接成“标题 - HotKeyHub”。
    QApplication::setApplicationDisplayName(QString());
    QApplication::setOrganizationName("HotKeyHub");
    QApplication::setApplicationVersion(QStringLiteral(HOTKEYHUB_VERSION));
    app.setWindowIcon(QIcon(QStringLiteral(":/app_icon.ico")));

    auto service = std::make_unique<HotKeyHub::WindowsHotkeyService>();

    // A normal launch keeps one client in the taskbar. Live-preview sessions
    // (HOTKEYHUB_CLIENT_DIR) may open several windows while editing the UI.
    const QString instanceKey =
        QStringLiteral("HotKeyHub-single-instance-%1")
            .arg(qEnvironmentVariable("USERNAME", QStringLiteral("user")));
    const bool singleInstance = qEnvironmentVariableIsEmpty("HOTKEYHUB_CLIENT_DIR");
    if (singleInstance) {
        QLocalSocket probe;
        probe.connectToServer(instanceKey);
        if (probe.waitForConnected(300)) {
            probe.write("activate");
            probe.waitForBytesWritten(300);
            return 0;
        }
    }

    std::unique_ptr<QLocalServer> instanceServer;
    if (singleInstance) {
        instanceServer = std::make_unique<QLocalServer>();
        QLocalServer::removeServer(instanceKey);
        if (!instanceServer->listen(instanceKey)) {
            // Two launches can race before the pipe exists; if the winner is
            // now listening, hand over activation and let it own the window.
            QLocalSocket retry;
            retry.connectToServer(instanceKey);
            if (retry.waitForConnected(500)) {
                retry.write("activate");
                retry.waitForBytesWritten(300);
                return 0;
            }
            instanceServer.reset();
        }
    }

    int exitCode = 0;
    {
        HotKeyHub::MainWindow window(std::move(service));
        QSettings windowSettings;
        const int savedWidth = windowSettings.value(QStringLiteral("window/width"), 0).toInt();
        const int savedHeight = windowSettings.value(QStringLiteral("window/height"), 0).toInt();
        const int savedX = windowSettings.value(QStringLiteral("window/x"), 0).toInt();
        const int savedY = windowSettings.value(QStringLiteral("window/y"), 0).toInt();
        const bool restoreMaximized =
            windowSettings.value(QStringLiteral("window/maximized"), false).toBool();

        bool restored = false;
        if (savedWidth >= 980 && savedHeight >= 620) {
            QRect savedRect(savedX, savedY, savedWidth, savedHeight);
            for (const QScreen* screen : QGuiApplication::screens()) {
                const QRect available = screen->availableGeometry();
                if (!available.intersects(savedRect)) {
                    continue;
                }
                savedRect.setWidth(qMin(savedRect.width(), available.width()));
                savedRect.setHeight(qMin(savedRect.height(), available.height()));
                savedRect.moveLeft(qMax(available.left(),
                                       qMin(savedRect.left(), available.right() - savedRect.width())));
                savedRect.moveTop(qMax(available.top(),
                                       qMin(savedRect.top(), available.bottom() - savedRect.height())));
                window.setGeometry(savedRect);
                restored = true;
                break;
            }
        }

        if (!restored) {
            int windowWidth = 1867;
            int windowHeight = 1133;
            if (const QScreen* screen = QGuiApplication::primaryScreen()) {
                const QRect available = screen->availableGeometry();
                windowWidth = qMin(windowWidth, qMax(980, available.width() - 80));
                windowHeight = qMin(windowHeight, qMax(620, available.height() - 80));
            }
            window.resize(windowWidth, windowHeight);
        }

        if (restoreMaximized) {
            window.showMaximized();
        } else {
            window.show();
        }
#ifdef _WIN32
        const HWND hwnd = reinterpret_cast<HWND>(window.winId());
        const bool dark =
            QGuiApplication::styleHints()->colorScheme() == Qt::ColorScheme::Dark;
        applyBorderlessWindowChrome(hwnd, dark);
#endif

        if (instanceServer) {
            QObject::connect(
                instanceServer.get(), &QLocalServer::newConnection,
                [&window, &instanceServer] {
                    while (QLocalSocket* connection = instanceServer->nextPendingConnection()) {
                        connection->deleteLater();
                        if (window.windowStates() & Qt::WindowMinimized) {
                            window.showNormal();
                        }
                        window.show();
                        window.raise();
                        window.requestActivate();
#ifdef _WIN32
                        SetForegroundWindow(reinterpret_cast<HWND>(window.winId()));
#endif
                    }
                });
        }

        exitCode = app.exec();

        const Qt::WindowStates states = window.windowStates();
        if (!(states & Qt::WindowMaximized) && !(states & Qt::WindowMinimized)) {
            const QRect geometry = window.geometry();
            windowSettings.setValue(QStringLiteral("window/x"), geometry.x());
            windowSettings.setValue(QStringLiteral("window/y"), geometry.y());
            windowSettings.setValue(QStringLiteral("window/width"), geometry.width());
            windowSettings.setValue(QStringLiteral("window/height"), geometry.height());
        }
        windowSettings.setValue(
            QStringLiteral("window/maximized"),
            static_cast<bool>(states & Qt::WindowMaximized));
    }
    return exitCode;
}

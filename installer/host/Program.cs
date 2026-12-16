using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HotKeyHubSetup
{
    internal static class Program
    {
        public static string AppVersion = "1.0.0";
        public static bool IsUninstaller;
        public static bool Quiet;
        public static string UiDir;
        public static string PayloadDir;
        public static string UninstallerSource;
        public static bool DevTools;

        public static string ResolveInstalledDirForUninstall()
        {
            string dir = InstallEngine.ReadInstalledLocation();
            if (!string.IsNullOrEmpty(dir) && InstallEngine.IsInstalledAt(dir)) return dir;
            string exeDir = Path.GetDirectoryName(Application.ExecutablePath);
            if (InstallEngine.IsInstalledAt(exeDir)) return exeDir;
            return null;
        }

        [DllImport("user32.dll")]
        static extern bool SetProcessDpiAwarenessContext(IntPtr context);

        [STAThread]
        static void Main(string[] args)
        {
            ParseArgs(args);
            LogReset();
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (Exception ex) { Log("dpi aware failed: " + ex.Message); }
            Log("start exe=" + Application.ExecutablePath + " uninstaller=" + IsUninstaller + " quiet=" + Quiet);
            try { PrepareHostAssemblies(); }
            catch (Exception ex) { MessageBox.Show("准备运行环境失败：" + ex.Message, "HotKeyHub", MessageBoxButtons.OK, MessageBoxIcon.Error); return; }

            if (IsUninstaller && Quiet)
            {
                try
                {
                    InstallEngine engine = new InstallEngine(Application.ExecutablePath, null, null);
                    string dir = ResolveInstalledDirForUninstall();
                    if (dir == null) { Log("quiet uninstall: install location not found"); Environment.Exit(1); }
                    engine.RunUninstall(dir);
                    Environment.Exit(0);
                }
                catch (Exception ex)
                {
                    Log("quiet uninstall failed: " + ex.Message);
                    Environment.Exit(1);
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += delegate(object s, ThreadExceptionEventArgs e) { Log("thread exception: " + e.Exception); };

            try
            {
                using (HostForm form = new HostForm())
                    Application.Run(form);
            }
            catch (Exception ex)
            {
                Log("fatal: " + ex);
                MessageBox.Show("安装程序无法启动：" + ex.Message, "HotKeyHub", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        static void ParseArgs(string[] args)
        {
            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i].ToLowerInvariant();
                if (a == "--uninstall" || a == "/uninstall" || a == "-uninstall") IsUninstaller = true;
                else if (a == "--quiet" || a == "/quiet" || a == "-q") Quiet = true;
                else if (a == "--devtools") DevTools = true;
                else if ((a == "--ui" || a == "/ui") && i + 1 < args.Length) UiDir = args[++i];
                else if ((a == "--payload" || a == "/payload") && i + 1 < args.Length) PayloadDir = args[++i];
                else if ((a == "--uninstaller-exe") && i + 1 < args.Length) UninstallerSource = args[++i];
            }
            string exeName = Path.GetFileNameWithoutExtension(Application.ExecutablePath).ToLowerInvariant();
            if (exeName.Contains("uninstall") || exeName.Contains("uninst")) IsUninstaller = true;
        }

        public static string LogPath
        {
            get { return Path.Combine(Path.GetTempPath(), "HotKeyHubSetup.log"); }
        }

        public static void Log(string message)
        {
            try
            {
                File.AppendAllText(LogPath, DateTime.Now.ToString("HH:mm:ss.fff") + " " + message + Environment.NewLine, Encoding.UTF8);
            }
            catch { }
        }

        static void LogReset()
        {
            try { if (File.Exists(LogPath)) File.Delete(LogPath); } catch { }
        }

        static void PrepareHostAssemblies()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            List<string> names = new List<string>(asm.GetManifestResourceNames());
            string[] wanted = { "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" };
            bool embedded = false;
            foreach (string n in names) if (n.EndsWith("Microsoft.Web.WebView2.Core.dll", StringComparison.OrdinalIgnoreCase)) embedded = true;
            if (!embedded) return;

            string dir = Path.Combine(Path.GetTempPath(), "HotKeyHubSetupHost", AppVersion);
            Directory.CreateDirectory(dir);
            foreach (string want in wanted)
            {
                string file = Path.Combine(dir, want);
                if (File.Exists(file)) continue;
                foreach (string n in names)
                {
                    if (!n.EndsWith(want, StringComparison.OrdinalIgnoreCase)) continue;
                    using (Stream s = asm.GetManifestResourceStream(n))
                    using (FileStream fs = new FileStream(file, FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        byte[] buf = new byte[81920];
                        int read;
                        while ((read = s.Read(buf, 0, buf.Length)) > 0) fs.Write(buf, 0, read);
                    }
                    break;
                }
            }
            SetDllDirectory(dir);
            try { LoadLibrary(Path.Combine(dir, "WebView2Loader.dll")); } catch { }
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e)
            {
                string file = Path.Combine(dir, new AssemblyName(e.Name).Name + ".dll");
                if (!File.Exists(file)) return null;
                return Assembly.LoadFrom(file);
            };
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool SetDllDirectory(string path);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string path);
    }

    public class HostForm : Form
    {
        WebView2 _web;
        JavaScriptSerializer _json = new JavaScriptSerializer();
        InstallEngine _engine;
        bool _uninstallMode;
        bool _jobRunning;
        string _uiDir;
        string _lang = "zh";

        public HostForm()
        {
            _uninstallMode = Program.IsUninstaller;
            ApplyLocalizedText();
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ApplyInitialSize();
            BackColor = Color.FromArgb(0xF8, 0xFB, 0xFC);
            DoubleBuffered = true;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            _web = new WebView2();
            _web.Dock = DockStyle.Fill;
            _web.DefaultBackgroundColor = Color.FromArgb(0xF8, 0xFB, 0xFC);
            Controls.Add(_web);
            Shown += delegate { InitWebView(); };
            Resize += delegate
            {
                ApplyRoundedRegion();
                if (_web == null || _web.CoreWebView2 == null) return;
                Dictionary<string, object> data = new Dictionary<string, object>();
                data["maximized"] = WindowState == FormWindowState.Maximized;
                SendEvent("window.state", data);
            };
        }

        void ApplyLocalizedText()
        {
            InstallEngine.Lang = _lang;
            if (_lang == "en")
                Text = _uninstallMode ? "HotKeyHub Uninstaller" : "HotKeyHub Setup";
            else
                Text = "热键管家 " + (_uninstallMode ? "卸载程序" : "安装程序");
        }

        void SetLanguage(string lang)
        {
            _lang = (lang == "en") ? "en" : "zh";
            ApplyLocalizedText();
        }

        string ReadInstalledLanguage()
        {
            try
            {
                string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"HotKeyHub\HotKeyHub\settings.json");
                if (File.Exists(file))
                {
                    Dictionary<string, object> data = _json.Deserialize<Dictionary<string, object>>(File.ReadAllText(file, Encoding.UTF8));
                    object value;
                    if (data != null && data.TryGetValue("language", out value) && value != null)
                    {
                        string lang = Convert.ToString(value).Trim().ToLowerInvariant();
                        if (lang == "en" || lang == "zh") return lang;
                    }
                }
            }
            catch { }
            return "zh";
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            ApplyRoundedRegion();
        }

        void ApplyInitialSize()
        {
            ClientSize = new Size(780, 560);
            CenterOnScreen();
        }

        void ApplyRasterScale(float scale)
        {
            if (scale <= 0) scale = 1;
            Rectangle wa = Screen.FromControl(this).WorkingArea;
            int logicalW = (int)(wa.Width / scale);
            int logicalH = (int)(wa.Height / scale);
            int w = Math.Min(780, Math.Max(640, logicalW - 40));
            int h = Math.Min(560, Math.Max(500, logicalH - 40));
            ClientSize = new Size((int)(w * scale), (int)(h * scale));
            MinimumSize = new Size((int)(640 * scale), (int)(500 * scale));
            CenterOnScreen();
            Program.Log("layout scale=" + scale + " css=" + w + "x" + h + " client=" + ClientSize.Width + "x" + ClientSize.Height);
        }

        void CenterOnScreen()
        {
            Rectangle wa = Screen.FromPoint(Cursor.Position).WorkingArea;
            Location = new Point(wa.Left + (wa.Width - Width) / 2, wa.Top + (wa.Height - Height) / 2);
        }

        protected override void OnDpiChanged(DpiChangedEventArgs e)
        {
            base.OnDpiChanged(e);
            CenterOnScreen();
            ApplyRoundedRegion();
        }

        void ApplyRoundedRegion()
        {
            try
            {
                if (!IsHandleCreated) return;
                if (WindowState != FormWindowState.Normal)
                {
                    SetWindowRgn(Handle, IntPtr.Zero, true);
                    return;
                }
                int radius = 16;
                using (Graphics g = CreateGraphics()) radius = (int)Math.Round(16f * g.DpiX / 96f);
                if (radius < 4) radius = 4;
                int w = Width, h = Height;
                if (w <= 0 || h <= 0) return;
                IntPtr rgn = CreateRoundRectRgn(0, 0, w + 1, h + 1, radius * 2, radius * 2);
                if (rgn == IntPtr.Zero) return;
                if (SetWindowRgn(Handle, rgn, true) == 0) DeleteObject(rgn);
            }
            catch (Exception ex) { Program.Log("rounded region failed: " + ex.Message); }
        }

        public void BringToFrontSafe()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            if (GetForegroundWindow() == Handle) return;
            SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, SwpNomove | SwpNosize | SwpShowwindow);
            SetForegroundWindow(Handle);
        }

        const uint SwpNosize = 0x0001;
        const uint SwpNomove = 0x0002;
        const uint SwpShowwindow = 0x0040;

        [DllImport("gdi32.dll")]
        static extern IntPtr CreateRoundRectRgn(int x1, int y1, int x2, int y2, int w, int h);
        [DllImport("user32.dll")]
        static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool bRedraw);
        [DllImport("gdi32.dll")]
        static extern bool DeleteObject(IntPtr hObject);
        [DllImport("user32.dll", SetLastError = true)]
        static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

        async void InitWebView()
        {
            try
            {
                _uiDir = PrepareUiDir();
                string userData = Path.Combine(Path.GetTempPath(), "HotKeyHubSetupWebView");
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userData, CreateOptions());
                await _web.EnsureCoreWebView2Async(env);
                CoreWebView2 core = _web.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDevToolsEnabled = Program.DevTools;
                try { core.Settings.AreBrowserAcceleratorKeysEnabled = false; } catch { }
                core.WebMessageReceived += OnWebMessage;
                core.SetVirtualHostNameToFolderMapping("setup.hotkeyhub.local", _uiDir, CoreWebView2HostResourceAccessKind.DenyCors);
                core.Navigate("https://setup.hotkeyhub.local/" + (_uninstallMode ? "uninstall.html" : "install.html"));
            }
            catch (Exception ex)
            {
                Program.Log("webview init failed: " + ex);
                string msg = "无法初始化安装界面（WebView2）。\n\n请安装 Microsoft Edge WebView2 运行时后重试：\nhttps://go.microsoft.com/fwlink/p/?LinkId=2124703";
                MessageBox.Show(this, msg + "\n\n" + ex.Message, "HotKeyHub", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }

        CoreWebView2EnvironmentOptions CreateOptions()
        {
            CoreWebView2EnvironmentOptions options = new CoreWebView2EnvironmentOptions();
            try { if (Program.DevTools) options.AdditionalBrowserArguments = "--remote-debugging-port=9333"; } catch { }
            return options;
        }

        string PrepareUiDir()
        {
            if (Program.UiDir != null && Directory.Exists(Program.UiDir)) return Program.UiDir;
            string dir = Path.Combine(Path.GetTempPath(), "HotKeyHubSetupUI", Program.AppVersion);
            Directory.CreateDirectory(dir);
            string[] files = { "install.html", "uninstall.html", "theme.css", "art.js", "app.js" };
            Assembly asm = Assembly.GetExecutingAssembly();
            List<string> resources = new List<string>(asm.GetManifestResourceNames());
            foreach (string file in files)
            {
                foreach (string name in resources)
                {
                    if (!name.EndsWith("." + file, StringComparison.OrdinalIgnoreCase)) continue;
                    using (Stream s = asm.GetManifestResourceStream(name))
                    using (FileStream fs = new FileStream(Path.Combine(dir, file), FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        byte[] buf = new byte[81920];
                        int read;
                        while ((read = s.Read(buf, 0, buf.Length)) > 0) fs.Write(buf, 0, read);
                    }
                    break;
                }
            }
            return dir;
        }

        void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                Dictionary<string, object> msg = _json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
                object idObj;
                msg.TryGetValue("id", out idObj);
                int id = idObj == null ? 0 : Convert.ToInt32(idObj);
                string cmd = msg.ContainsKey("cmd") ? Convert.ToString(msg["cmd"]) : "";
                Dictionary<string, object> args = null;
                if (msg.ContainsKey("args") && msg["args"] is Dictionary<string, object>)
                    args = (Dictionary<string, object>)msg["args"];
                Program.Log("cmd=" + cmd);
                HandleCommand(id, cmd, args ?? new Dictionary<string, object>());
            }
            catch (Exception ex)
            {
                Program.Log("message error: " + ex);
            }
        }

        void HandleCommand(int id, string cmd, Dictionary<string, object> args)
        {
            switch (cmd)
            {
                case "ready":
                    {
                        SetLanguage(GetString(args, "lang"));
                        object dpr;
                        if (args != null && args.TryGetValue("dpr", out dpr) && dpr != null)
                        {
                            double value = Convert.ToDouble(dpr);
                            if (Math.Abs(value - 1.0) > 0.01) ApplyRasterScale((float)value);
                        }
                        Reply(id, true, ReadyInfo(), null);
                        return;
                    }
                case "setLanguage":
                    SetLanguage(GetString(args, "lang"));
                    Reply(id, true, true, null);
                    return;
                case "validate":
                    {
                        string path = GetString(args, "path");
                        string err = InstallEngine.ValidateDestination(path) + InstallEngine.CheckWritable(path);
                        Reply(id, true, err, null);
                        return;
                    }
                case "browse":
                    Reply(id, true, Browse(GetString(args, "path")), null);
                    return;
                case "install.start":
                    StartInstall(args, id);
                    return;
                case "install.cancel":
                    if (_engine != null) _engine.Cancelled = true;
                    Reply(id, true, true, null);
                    return;
                case "uninstall.start":
                    StartUninstall(args, id);
                    return;
                case "app.closeRunning":
                    Reply(id, true, CloseRunning(), null);
                    return;
                case "app.launch":
                    Reply(id, true, LaunchApp(), null);
                    return;
                case "shell.open":
                    Reply(id, true, OpenFolder(GetString(args, "path")), null);
                    return;
                case "shell.url":
                    {
                        try { Process.Start(GetString(args, "url")); Reply(id, true, true, null); }
                        catch (Exception ex) { Reply(id, false, null, ex.Message); }
                        return;
                    }
                case "clipboard.copy":
                    {
                        try { Clipboard.SetText(GetString(args, "text")); Reply(id, true, true, null); }
                        catch (Exception ex) { Reply(id, false, null, ex.Message); }
                        return;
                    }
                case "window.drag":
                    BringToFrontSafe();
                    DragWindow(GetString(args, "mode"));
                    Reply(id, true, true, null);
                    return;
                case "window.focus":
                    BringToFrontSafe();
                    Reply(id, true, true, null);
                    return;
                case "window.minimize":
                    WindowState = FormWindowState.Minimized;
                    Reply(id, true, true, null);
                    return;
                case "window.maximize":
                    WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                    Reply(id, true, WindowState == FormWindowState.Maximized, null);
                    return;
                case "window.close":
                    Reply(id, true, true, null);
                    BeginInvoke(new Action(Close));
                    return;
                case "app.quit":
                    Reply(id, true, true, null);
                    BeginInvoke(new Action(Close));
                    return;
                case "install.finish":
                    {
                        bool launch = GetBool(args, "launch");
                        Reply(id, true, true, null);
                        BeginInvoke(new Action(delegate { Close(); if (launch) LaunchInstalledApp(); }));
                    }
                    return;
                case "uninstall.finish":
                    Reply(id, true, true, null);
                    BeginInvoke(new Action(Close));
                    return;
                case "log":
                    Program.Log("ui: " + GetString(args, "text"));
                    Reply(id, true, true, null);
                    return;
                default:
                    Reply(id, false, null, "unknown command: " + cmd);
                    return;
            }
        }

        object ReadyInfo()
        {
            string dir = _uninstallMode ? (Program.ResolveInstalledDirForUninstall() ?? Path.GetDirectoryName(Application.ExecutablePath)) : (InstallEngine.ReadInstalledLocation() ?? InstallEngine.DefaultInstallDir);
            bool installed = InstallEngine.IsInstalledAt(dir);
            bool running = InstallEngine.FindRunningFrom(dir).Count > 0;
            long needed = 0;
            if (_uninstallMode) needed = InstallEngine.DirectorySize(dir);
            else
            {
                try
                {
                    if (Program.PayloadDir != null) needed = InstallEngine.PayloadSize(Program.PayloadDir, null);
                    else needed = InstallEngine.PayloadSize(null, OpenPayloadStream());
                }
                catch (Exception ex) { Program.Log("payload size failed: " + ex.Message); }
            }
            long free = 0;
            try
            {
                string root = Path.GetPathRoot(dir);
                if (root != null && DriveInfo.GetDrives().Length > 0)
                    foreach (DriveInfo d in DriveInfo.GetDrives())
                        if (d.Name.Equals(root, StringComparison.OrdinalIgnoreCase) && d.IsReady) { free = d.AvailableFreeSpace; break; }
            }
            catch { }
            Dictionary<string, object> info = new Dictionary<string, object>();
            info["mode"] = _uninstallMode ? "uninstall" : "install";
            info["version"] = _uninstallMode ? (InstallEngine.ReadInstalledVersion() ?? Program.AppVersion) : Program.AppVersion;
            info["installPath"] = dir;
            info["defaultPath"] = InstallEngine.DefaultInstallDir;
            info["dataPath"] = InstallEngine.DataDir;
            info["installed"] = installed;
            info["running"] = running;
            info["neededBytes"] = needed;
            info["neededText"] = InstallEngine.FormatBytes(needed);
            info["freeBytes"] = free;
            info["freeText"] = InstallEngine.FormatBytes(free);
            info["desktopShortcut"] = _uninstallMode ? File.Exists(InstallEngine.DesktopShortcutPath) : true;
            info["platform"] = "windows";
            info["language"] = ReadInstalledLanguage();
            return info;
        }

        Stream OpenPayloadStream()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            foreach (string name in asm.GetManifestResourceNames())
                if (name.EndsWith("payload.zip", StringComparison.OrdinalIgnoreCase))
                    return asm.GetManifestResourceStream(name);
            return null;
        }

        string Browse(string current)
        {
            using (FolderBrowserDialog dlg = new FolderBrowserDialog())
            {
                dlg.Description = _lang == "en" ? "Choose where to install HotKeyHub" : "选择热键管家的安装位置";
                dlg.ShowNewFolderButton = true;
                try { if (!string.IsNullOrEmpty(current) && Directory.Exists(current)) dlg.SelectedPath = current; } catch { }
                if (dlg.ShowDialog(this) == DialogResult.OK) return dlg.SelectedPath;
            }
            return null;
        }

        void StartInstall(Dictionary<string, object> args, int id)
        {
            SetLanguage(GetString(args, "lang"));
            string busyText = _lang == "en" ? "Another task is already running" : "已有任务进行中";
            if (_jobRunning) { Reply(id, false, null, busyText); return; }
            string path = GetString(args, "path").Trim();
            string err = InstallEngine.ValidateDestination(path);
            if (err.Length > 0) { Reply(id, false, null, err); return; }
            bool desktop = GetBool(args, "desktop");
            _engine = new InstallEngine(Application.ExecutablePath, Program.PayloadDir, Program.UninstallerSource);
            _engine.Progress = delegate(int pct, string text) { SendProgress("install", pct, text); };
            _jobRunning = true;
            Reply(id, true, true, null);
            Thread t = new Thread(delegate()
            {
                try
                {
                    _engine.RunInstall(path, desktop);
                    _jobRunning = false;
                    SendEvent("install.done", null);
                }
                catch (InstallError ex)
                {
                    _jobRunning = false;
                    SendFailure("install", ex.Code, ex.Message);
                }
                catch (Exception ex)
                {
                    _jobRunning = false;
                    SendFailure("install", "E_UNKNOWN", (_lang == "en" ? "Installation failed: " : "安装失败：") + ex.Message);
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        void StartUninstall(Dictionary<string, object> args, int id)
        {
            SetLanguage(GetString(args, "lang"));
            if (_jobRunning) { Reply(id, false, null, _lang == "en" ? "Another task is already running" : "已有任务进行中"); return; }
            if (!_uninstallMode) { Reply(id, false, null, _lang == "en" ? "This program is not the uninstaller." : "当前不是卸载程序，无法执行卸载。"); return; }
            string dir = Program.ResolveInstalledDirForUninstall();
            if (dir == null) { Reply(id, false, null, _lang == "en" ? "HotKeyHub installation was not found. It may already be uninstalled." : "没有找到热键管家的安装信息，可能已经卸载。"); return; }
            _engine = new InstallEngine(Application.ExecutablePath, null, null);
            _engine.Progress = delegate(int pct, string text) { SendProgress("uninstall", pct, text); };
            _jobRunning = true;
            Reply(id, true, true, null);
            Thread t = new Thread(delegate()
            {
                try
                {
                    _engine.RunUninstall(dir);
                    _jobRunning = false;
                    SendEvent("uninstall.done", null);
                }
                catch (InstallError ex)
                {
                    _jobRunning = false;
                    SendFailure("uninstall", ex.Code, ex.Message);
                }
                catch (Exception ex)
                {
                    _jobRunning = false;
                    SendFailure("uninstall", "E_UNKNOWN", (_lang == "en" ? "Uninstallation failed: " : "卸载失败：") + ex.Message);
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        bool CloseRunning()
        {
            string dir = InstallEngine.ReadInstalledLocation();
            if (dir == null) dir = Path.GetDirectoryName(Application.ExecutablePath);
            return InstallEngine.KillRunning(dir);
        }

        bool LaunchApp()
        {
            string dir = InstallEngine.ReadInstalledLocation() ?? InstallEngine.DefaultInstallDir;
            string exe = Path.Combine(dir, InstallEngine.AppExe);
            if (!File.Exists(exe)) return false;
            try { Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = dir, UseShellExecute = true }); return true; }
            catch { return false; }
        }

        void LaunchInstalledApp()
        {
            LaunchApp();
        }

        bool OpenFolder(string path)
        {
            try
            {
                if (string.IsNullOrEmpty(path)) return false;
                if (Directory.Exists(path)) { Process.Start("explorer.exe", "\"" + path + "\""); return true; }
                if (File.Exists(path)) { Process.Start("explorer.exe", "/select,\"" + path + "\""); return true; }
                return false;
            }
            catch { return false; }
        }

        void DragWindow(string mode)
        {
            int hit = 2;
            switch (mode)
            {
                case "left": hit = 10; break;
                case "right": hit = 11; break;
                case "top": hit = 12; break;
                case "bottom": hit = 15; break;
                case "topleft": hit = 13; break;
                case "topright": hit = 14; break;
                case "bottomleft": hit = 16; break;
                case "bottomright": hit = 17; break;
                default: hit = 2; break;
            }
            ReleaseCapture();
            SendMessage(Handle, 0xA1, (IntPtr)hit, IntPtr.Zero);
        }

        [DllImport("user32.dll")]
        static extern bool ReleaseCapture();
        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

        void Reply(int id, bool ok, object data, string error)
        {
            Dictionary<string, object> msg = new Dictionary<string, object>();
            msg["id"] = id;
            msg["ok"] = ok;
            if (data != null) msg["data"] = data;
            if (error != null) msg["error"] = error;
            SendJson(msg);
        }

        void SendEvent(string name, object data)
        {
            Dictionary<string, object> msg = new Dictionary<string, object>();
            msg["event"] = name;
            if (data != null) msg["data"] = data;
            SendJson(msg);
        }

        void SendFailure(string mode, string code, string message)
        {
            Dictionary<string, object> data = new Dictionary<string, object>();
            data["mode"] = mode;
            data["code"] = code;
            data["message"] = message;
            SendEvent(mode + ".failed", data);
        }

        void SendProgress(string mode, int percent, string text)
        {
            Dictionary<string, object> data = new Dictionary<string, object>();
            data["mode"] = mode;
            data["percent"] = percent;
            data["text"] = text;
            SendEvent("progress", data);
        }

        void SendJson(Dictionary<string, object> msg)
        {
            string json = _json.Serialize(msg);
            try
            {
                if (InvokeRequired) BeginInvoke(new Action(delegate { _web.CoreWebView2.PostWebMessageAsJson(json); }));
                else _web.CoreWebView2.PostWebMessageAsJson(json);
            }
            catch (Exception ex) { Program.Log("post message failed: " + ex.Message); }
        }

        static string GetString(Dictionary<string, object> args, string key)
        {
            object value;
            if (args != null && args.TryGetValue(key, out value) && value != null) return Convert.ToString(value);
            return "";
        }

        static bool GetBool(Dictionary<string, object> args, string key)
        {
            object value;
            if (args != null && args.TryGetValue(key, out value) && value != null)
            {
                if (value is bool) return (bool)value;
                return Convert.ToString(value) == "true" || Convert.ToString(value) == "1";
            }
            return false;
        }

        protected override void WndProc(ref Message m)
        {
            const int WM_NCHITTEST = 0x0084;
            if (m.Msg == WM_NCHITTEST && WindowState == FormWindowState.Normal)
            {
                base.WndProc(ref m);
                Point pos = PointToClient(new Point(m.LParam.ToInt32() & 0xffff, m.LParam.ToInt32() >> 16));
                const int grip = 6;
                bool left = pos.X <= grip, right = pos.X >= ClientSize.Width - grip;
                bool top = pos.Y <= grip, bottom = pos.Y >= ClientSize.Height - grip;
                if (left && top) m.Result = (IntPtr)13;
                else if (right && top) m.Result = (IntPtr)14;
                else if (left && bottom) m.Result = (IntPtr)16;
                else if (right && bottom) m.Result = (IntPtr)17;
                else if (left) m.Result = (IntPtr)10;
                else if (right) m.Result = (IntPtr)11;
                else if (top) m.Result = (IntPtr)12;
                else if (bottom) m.Result = (IntPtr)15;
                return;
            }
            base.WndProc(ref m);
        }
    }
}

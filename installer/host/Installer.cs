using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace HotKeyHubSetup
{
    public class InstallError : Exception
    {
        public string Code;
        public string Phase;
        public InstallError(string code, string phase, string message) : base(message)
        {
            Code = code;
            Phase = phase;
        }
    }

    public class InstallEngine
    {
        public const string AppName = "热键管家";
        public const string AppExe = "HotKeyHub.exe";
        public const string Publisher = "深圳市曜构智能科技有限公司";
        public const string HomeUrl = "https://lumaforge.cn";
        public const string RegKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\HotKeyHub";
        public const string StartMenuFolderName = "热键管家";
        public const string LegacyStartMenuFolderName = "热键管家 · HotKeyHub";
        public static string Lang = "zh";
        public static bool IsEnglish { get { return Lang == "en"; } }
        public static string L(string zh, string en) { return IsEnglish ? en : zh; }

        public static string DefaultInstallDir
        {
            get
            {
                if (Directory.Exists(@"D:\")) return @"D:\Apps\HotKeyHub";
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\HotKeyHub");
            }
        }

        public static string DataDir
        {
            get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "HotKeyHub"); }
        }

        public static string StartMenuDir
        {
            get
            {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                    @"Microsoft\Windows\Start Menu\Programs\" + StartMenuFolderName);
            }
        }

        public static string DesktopShortcutPath
        {
            get
            {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), StartMenuFolderName + ".lnk");
            }
        }

        public static string LegacyStartMenuDir
        {
            get
            {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                    @"Microsoft\Windows\Start Menu\Programs\" + LegacyStartMenuFolderName);
            }
        }

        public static string LegacyDesktopShortcutPath
        {
            get
            {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), LegacyStartMenuFolderName + ".lnk");
            }
        }

        public Action<int, string> Progress;
        public volatile bool Cancelled;
        private string _setupExePath;
        private string _payloadDir;
        private string _uninstallerSource;

        public InstallEngine(string setupExePath, string payloadDir, string uninstallerSource)
        {
            _setupExePath = setupExePath;
            _payloadDir = payloadDir;
            _uninstallerSource = uninstallerSource;
        }

        void Report(int percent, string text)
        {
            if (Progress != null) Progress(percent, text);
        }

        void CheckCancel()
        {
            if (Cancelled) throw new InstallError("E_CANCELLED", "extract", L("安装已取消。", "Installation was cancelled."));
        }

        public static string ReadInstalledVersion()
        {
            try
            {
                object v = Registry.CurrentUser.OpenSubKey(RegKey, false).GetValue("DisplayVersion");
                return v == null ? null : v.ToString();
            }
            catch { return null; }
        }

        public static string ReadInstalledLocation()
        {
            try
            {
                object v = Registry.CurrentUser.OpenSubKey(RegKey, false).GetValue("InstallLocation");
                return v == null ? null : v.ToString();
            }
            catch { return null; }
        }

        public static bool IsInstalledAt(string dir)
        {
            return dir != null && File.Exists(Path.Combine(dir, AppExe)) && File.Exists(Path.Combine(dir, "uninstall.exe"));
        }

        public static List<Process> FindRunningFrom(string dir)
        {
            List<Process> list = new List<Process>();
            foreach (Process p in Process.GetProcessesByName("HotKeyHub"))
            {
                string path = "";
                try { path = p.MainModule.FileName; } catch { path = ""; }
                if (path.Length > 0 && IsUnder(path, dir)) list.Add(p);
            }
            return list;
        }

        static bool IsUnder(string path, string dir)
        {
            if (dir == null) return false;
            try
            {
                string full = Path.GetFullPath(path).ToLowerInvariant();
                string root = Path.GetFullPath(dir).ToLowerInvariant();
                if (!root.EndsWith("\\")) root += "\\";
                return full.StartsWith(root);
            }
            catch { return false; }
        }

        public static bool KillRunning(string dir)
        {
            bool ok = true;
            foreach (Process p in FindRunningFrom(dir))
            {
                try { p.Kill(); p.WaitForExit(5000); }
                catch { ok = false; }
            }
            return ok;
        }

        public static long PayloadSize(string payloadDir, Stream zipStream)
        {
            long total = 0;
            if (zipStream != null)
            {
                using (ZipArchive zip = new ZipArchive(zipStream, ZipArchiveMode.Read, true))
                {
                    foreach (ZipArchiveEntry e in zip.Entries)
                    {
                        if (e.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
                        total += e.Length;
                    }
                }
            }
            else if (payloadDir != null && Directory.Exists(payloadDir))
            {
                foreach (string f in Directory.GetFiles(payloadDir, "*", SearchOption.AllDirectories))
                    total += new FileInfo(f).Length;
            }
            return total;
        }

        public static long DirectorySize(string dir)
        {
            long total = 0;
            if (dir == null || !Directory.Exists(dir)) return 0;
            try
            {
                foreach (string f in Directory.GetFiles(dir, "*", SearchOption.AllDirectories))
                {
                    try { total += new FileInfo(f).Length; } catch { }
                }
            }
            catch { }
            return total;
        }

        public static string ValidateDestination(string path)
        {
            if (path == null) return L("请输入安装位置。", "Enter an installation location.");
            path = path.Trim();
            if (path.Length == 0) return L("请输入安装位置。", "Enter an installation location.");
            if (!Path.IsPathRooted(path)) return L("请输入带盘符的完整路径。", "Enter a full path with a drive letter.");
            if (path.IndexOfAny(new char[] { '<', '>', '"', '|', '?', '*' }) >= 0) return L("路径包含无效字符。", "The path contains invalid characters.");
            string root = Path.GetPathRoot(path);
            if (!Directory.Exists(root)) return L("目标磁盘不存在。", "The destination drive does not exist.");
            try
            {
                string full = Path.GetFullPath(path);
                string win = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.Windows));
                if (full.TrimEnd('\\').ToLowerInvariant().StartsWith(win.TrimEnd('\\').ToLowerInvariant())) return L("不能安装到 Windows 目录。", "Cannot install into the Windows folder.");
            }
            catch { }
            return "";
        }

        public static string CheckWritable(string path)
        {
            try
            {
                string probeDir = path;
                if (!Directory.Exists(probeDir))
                {
                    string parent = Path.GetDirectoryName(probeDir.TrimEnd('\\'));
                    while (parent != null && !Directory.Exists(parent)) parent = Path.GetDirectoryName(parent);
                    if (parent == null || !Directory.Exists(parent)) return L("目标目录不可写。", "The destination folder is not writable.");
                    probeDir = parent;
                }
                string probe = Path.Combine(probeDir, ".hkh_write_test_" + Guid.NewGuid().ToString("N") + ".tmp");
                using (FileStream fs = new FileStream(probe, FileMode.CreateNew, FileAccess.Write)) { fs.WriteByte(0); }
                File.Delete(probe);
                return "";
            }
            catch { return L("目标目录不可写，请换一个位置或检查权限。", "The destination folder is not writable. Choose another location or check permissions."); }
        }

        // ---------- install ----------

        public void RunInstall(string targetDir, bool desktopShortcut)
        {
            targetDir = targetDir.Trim().TrimEnd('\\');
            Report(0, L("正在准备安装…", "Preparing installation…"));
            string writable = CheckWritable(targetDir);
            if (writable.Length != 0) throw new InstallError("E_PATH", "prepare", writable);
            if (FindRunningFrom(targetDir).Count > 0)
                throw new InstallError("E_RUNNING", "prepare", L("热键管家正在运行，请先关闭程序后再安装。", "HotKeyHub is running. Close it before installing."));

            long needed = 0;
            try { needed = PayloadSize(_payloadDir, _payloadDir == null ? OpenEmbeddedPayload() : null); } catch { }
            try
            {
                string root = Path.GetPathRoot(targetDir);
                foreach (DriveInfo d in DriveInfo.GetDrives())
                {
                    if (!d.Name.Equals(root, StringComparison.OrdinalIgnoreCase) || !d.IsReady) continue;
                    if (needed > 0 && d.AvailableFreeSpace < needed + 32L * 1024 * 1024)
                        throw new InstallError("E_SPACE", "prepare", L("磁盘空间不足，至少需要 ", "Not enough disk space. At least ") + FormatBytes(needed + 32L * 1024 * 1024) + L(" 可用空间。", " of free space is required."));
                    break;
                }
            }
            catch (InstallError) { throw; }
            catch { }

            string stage = targetDir + ".installing";
            string old = null;
            bool committed = false;
            TryDeleteDir(stage);
            Directory.CreateDirectory(stage);
            try
            {
                ExtractPayload(stage);
                if (Cancelled) throw new InstallError("E_CANCELLED", "extract", L("安装已取消。", "Installation was cancelled."));
                if (FindRunningFrom(targetDir).Count > 0)
                    throw new InstallError("E_RUNNING", "extract", L("热键管家正在运行，请先关闭程序后再安装。", "HotKeyHub is running. Close it before installing."));
                Report(82, L("正在写入程序文件…", "Writing program files…"));
                if (Directory.Exists(targetDir))
                {
                    old = targetDir + ".old";
                    TryDeleteDir(old);
                    try { Directory.Move(targetDir, old); }
                    catch (Exception ex) { throw new InstallError("E_LOCKED", "copy", L("无法替换现有程序文件，请关闭正在使用它们的程序后重试。(", "Unable to replace existing program files. Close the programs using them and try again. (") + ex.Message + ")"); }
                }
                try { Directory.Move(stage, targetDir); committed = true; }
                catch (Exception ex)
                {
                    if (old != null && Directory.Exists(old)) { try { Directory.Move(old, targetDir); } catch { } }
                    throw new InstallError("E_LOCKED", "copy", L("无法写入安装目录：", "Unable to write to the installation folder: ") + ex.Message);
                }
                Report(86, L("正在创建快捷方式…", "Creating shortcuts…"));
                CreateShortcuts(targetDir, desktopShortcut);
                Report(92, L("正在写入卸载信息…", "Writing uninstall information…"));
                InstallUninstaller(targetDir);
                WriteRegistry(targetDir);
                WriteInitialClientLanguage();
                Report(100, L("安装完成", "Installation complete"));
                TryDeleteDir(old);
            }
            catch (InstallError)
            {
                RollbackInstall(targetDir, stage, old, committed);
                throw;
            }
            catch (Exception ex)
            {
                RollbackInstall(targetDir, stage, old, committed);
                throw new InstallError("E_INSTALL", "install", L("安装失败：", "Installation failed: ") + ex.Message);
            }
        }

        void RollbackInstall(string targetDir, string stage, string old, bool committed)
        {
            TryDeleteDir(stage);
            if (committed)
            {
                TryDeleteDir(targetDir);
                if (old != null && Directory.Exists(old))
                {
                    try { Directory.Move(old, targetDir); } catch { }
                }
            }
            TryDeleteDir(old);
            TryDeleteDir(StartMenuDir);
            TryDeleteFile(DesktopShortcutPath);
            try { Registry.CurrentUser.DeleteSubKeyTree(RegKey, false); } catch { }
        }

        void ExtractPayload(string targetDir)
        {
            Stream zipStream = null;
            ZipArchive zip = null;
            try
            {
                if (_payloadDir != null && Directory.Exists(_payloadDir))
                {
                    CopyFromFolder(_payloadDir, targetDir);
                }
                else
                {
                    zipStream = OpenEmbeddedPayload();
                    if (zipStream == null) throw new InstallError("E_PAYLOAD", "extract", L("安装资源缺失。", "Installation resources are missing."));
                    zip = new ZipArchive(zipStream, ZipArchiveMode.Read, true);
                    CopyFromZip(zip, targetDir);
                }
            }
            finally
            {
                if (zip != null) zip.Dispose();
                if (zipStream != null) zipStream.Dispose();
            }
        }

        void CopyFromFolder(string source, string target)
        {
            List<string> files = new List<string>(Directory.GetFiles(source, "*", SearchOption.AllDirectories));
            long total = 0;
            foreach (string f in files) total += new FileInfo(f).Length;
            long copied = 0;
            string srcFull = Path.GetFullPath(source).TrimEnd('\\');
            foreach (string f in files)
            {
                CheckCancel();
                string rel = f.Substring(srcFull.Length + 1);
                string dest = Path.Combine(target, rel);
                string parent = Path.GetDirectoryName(dest);
                if (!Directory.Exists(parent)) Directory.CreateDirectory(parent);
                File.Copy(f, dest, true);
                copied += new FileInfo(f).Length;
                Report(total == 0 ? 80 : (int)(copied * 80 / total), L("正在解压文件…", "Extracting files…"));
            }
        }

        void CopyFromZip(ZipArchive zip, string target)
        {
            long total = 0;
            foreach (ZipArchiveEntry e in zip.Entries)
            {
                if (e.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
                total += e.Length;
            }
            long copied = 0;
            byte[] buffer = new byte[128 * 1024];
            foreach (ZipArchiveEntry e in zip.Entries)
            {
                CheckCancel();
                if (e.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
                string rel = e.FullName.Replace('/', '\\');
                string dest = Path.Combine(target, rel);
                string parent = Path.GetDirectoryName(dest);
                if (!Directory.Exists(parent)) Directory.CreateDirectory(parent);
                using (Stream input = e.Open())
                using (FileStream output = new FileStream(dest, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    int read;
                    while ((read = input.Read(buffer, 0, buffer.Length)) > 0)
                    {
                        CheckCancel();
                        output.Write(buffer, 0, read);
                        copied += read;
                        if (total > 0)
                        {
                            int pct = (int)(copied * 80 / total);
                            if (pct > 80) pct = 80;
                            Report(pct, L("正在解压文件…", "Extracting files…"));
                        }
                    }
                }
            }
        }

        Stream OpenEmbeddedPayload()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            foreach (string name in asm.GetManifestResourceNames())
            {
                if (name.EndsWith("payload.zip", StringComparison.OrdinalIgnoreCase))
                    return asm.GetManifestResourceStream(name);
            }
            return null;
        }

        void CreateShortcuts(string targetDir, bool desktopShortcut)
        {
            CleanupLegacyShortcuts();
            Directory.CreateDirectory(StartMenuDir);
            string exe = Path.Combine(targetDir, AppExe);
            string uninstaller = Path.Combine(targetDir, "uninstall.exe");
            CreateShortcut(Path.Combine(StartMenuDir, StartMenuFolderName + ".lnk"), exe, targetDir, exe, "热键管家");
            CreateShortcut(Path.Combine(StartMenuDir, "卸载 " + StartMenuFolderName + ".lnk"), uninstaller, targetDir, exe, "卸载 热键管家");
            if (desktopShortcut)
                CreateShortcut(DesktopShortcutPath, exe, targetDir, exe, "热键管家");
            else
                TryDeleteFile(DesktopShortcutPath);
        }

        static void CleanupLegacyShortcuts()
        {
            TryDeleteDir(LegacyStartMenuDir);
            TryDeleteFile(LegacyDesktopShortcutPath);
        }

        static void CreateShortcut(string lnkPath, string targetPath, string workDir, string iconPath, string description)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) throw new InstallError("E_SHORTCUT", "shortcut", L("无法创建快捷方式。", "Unable to create a shortcut."));
            dynamic shell = Activator.CreateInstance(shellType);
            dynamic sc = shell.CreateShortcut(lnkPath);
            sc.TargetPath = targetPath;
            sc.WorkingDirectory = workDir;
            sc.IconLocation = iconPath + ",0";
            sc.Description = description;
            sc.Save();
        }

        void InstallUninstaller(string targetDir)
        {
            string dest = Path.Combine(targetDir, "uninstall.exe");
            Stream embedded = FindResource("uninstall.exe");
            if (embedded != null)
            {
                using (embedded)
                using (FileStream fs = new FileStream(dest, FileMode.Create, FileAccess.Write, FileShare.None))
                    CopyStream(embedded, fs);
                return;
            }
            if (_uninstallerSource != null && File.Exists(_uninstallerSource))
            {
                File.Copy(_uninstallerSource, dest, true);
                return;
            }
            throw new InstallError("E_UNINSTALLER", "register", L("卸载程序资源缺失。", "Uninstaller resources are missing."));
        }

        static Stream FindResource(string suffix)
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            foreach (string name in asm.GetManifestResourceNames())
                if (name.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                    return asm.GetManifestResourceStream(name);
            return null;
        }

        static void CopyStream(Stream input, Stream output)
        {
            byte[] buffer = new byte[81920];
            int read;
            while ((read = input.Read(buffer, 0, buffer.Length)) > 0) output.Write(buffer, 0, read);
        }

        void WriteRegistry(string targetDir)
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(RegKey))
            {
                key.SetValue("DisplayName", AppName);
                key.SetValue("DisplayVersion", Program.AppVersion);
                key.SetValue("Publisher", Publisher);
                key.SetValue("InstallLocation", targetDir);
                key.SetValue("DisplayIcon", Path.Combine(targetDir, AppExe) + ",0");
                key.SetValue("UninstallString", "\"" + Path.Combine(targetDir, "uninstall.exe") + "\"");
                key.SetValue("QuietUninstallString", "\"" + Path.Combine(targetDir, "uninstall.exe") + "\" --quiet");
                key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
                key.SetValue("EstimatedSize", (int)(DirectorySize(targetDir) / 1024), RegistryValueKind.DWord);
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                key.SetValue("URLInfoAbout", HomeUrl);
                key.SetValue("HelpLink", HomeUrl);
            }
        }

        void WriteInitialClientLanguage()
        {
            if (!IsEnglish) return;
            try
            {
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"HotKeyHub\HotKeyHub");
                Directory.CreateDirectory(dir);
                string file = Path.Combine(dir, "settings.json");
                Dictionary<string, object> data = new Dictionary<string, object>();
                if (File.Exists(file))
                {
                    try
                    {
                        JavaScriptSerializer serializer = new JavaScriptSerializer();
                        Dictionary<string, object> saved = serializer.Deserialize<Dictionary<string, object>>(File.ReadAllText(file, Encoding.UTF8));
                        if (saved != null) data = saved;
                    }
                    catch { }
                }
                data["language"] = "en";
                File.WriteAllText(file, new JavaScriptSerializer().Serialize(data), new UTF8Encoding(false));
            }
            catch { }
        }

        // ---------- uninstall ----------

        public void RunUninstall(string installDir)
        {
            Report(0, L("正在准备卸载…", "Preparing uninstallation…"));
            if (FindRunningFrom(installDir).Count > 0)
                throw new InstallError("E_RUNNING", "prepare", L("热键管家正在运行，请先关闭程序后再卸载。", "HotKeyHub is running. Close it before uninstalling."));
            Thread.Sleep(200);
            Report(8, L("正在删除文件…", "Removing files…"));

            TryDeleteDir(StartMenuDir);
            TryDeleteFile(DesktopShortcutPath);
            CleanupLegacyShortcuts();
            Report(18, L("正在清理快捷方式…", "Cleaning up shortcuts…"));

            List<string> files = new List<string>();
            try
            {
                if (Directory.Exists(installDir))
                    files.AddRange(Directory.GetFiles(installDir, "*", SearchOption.AllDirectories));
            }
            catch { }
            long total = 0;
            foreach (string f in files) { try { total += new FileInfo(f).Length; } catch { } }
            long done = 0;
            List<string> failed = new List<string>();
            foreach (string f in files)
            {
                try { File.Delete(f); } catch { failed.Add(f); }
                done++;
                int pct = total == 0 ? 70 : 20 + (int)(done * 55 / Math.Max(1, files.Count));
                Report(pct > 78 ? 78 : pct, L("正在删除文件…", "Removing files…"));
                if (Cancelled) throw new InstallError("E_CANCELLED", "delete", L("卸载已取消。", "Uninstallation was cancelled."));
            }

            Report(82, L("正在移除卸载信息…", "Removing uninstall information…"));
            try { Registry.CurrentUser.DeleteSubKeyTree(RegKey, false); } catch { }

            Report(90, L("正在清理残留…", "Cleaning up leftover files…"));
            foreach (string f in failed) TryMarkDeleteOnReboot(f);
            try { Directory.Delete(installDir, true); } catch { }
            ScheduleTreeCleanup(installDir);
            Report(100, L("卸载完成", "Uninstallation complete"));
        }

        static void ScheduleTreeCleanup(string dir)
        {
            try
            {
                if (!Directory.Exists(dir)) return;
                int pid = Process.GetCurrentProcess().Id;
                string bat = Path.Combine(Path.GetTempPath(), "HotKeyHub-cleanup-" + pid + ".bat");
                string text = "@echo off\r\n:wait\r\ntasklist /FI \"PID eq " + pid + "\" 2>nul | find \"" + pid + "\" >nul\r\nif not errorlevel 1 (\r\n  ping -n 2 127.0.0.1 >nul\r\n  goto wait\r\n)\r\nrmdir /s /q \"" + dir + "\"\r\ndel \"%~f0\"\r\n";
                File.WriteAllText(bat, text, Encoding.Default);
                ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c \"" + bat + "\"");
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                Process.Start(psi);
            }
            catch { }
        }

        static void TryMarkDeleteOnReboot(string file)
        {
            try { MoveFileEx(file, null, MOVEFILE_DELAY_UNTIL_REBOOT); } catch { }
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool MoveFileEx(string existingFileName, string newFileName, int flags);
        const int MOVEFILE_DELAY_UNTIL_REBOOT = 4;

        public static void TryDeleteDir(string dir)
        {
            try { if (Directory.Exists(dir)) Directory.Delete(dir, true); } catch { }
        }

        public static void TryDeleteFile(string file)
        {
            try { if (File.Exists(file)) File.Delete(file); } catch { }
        }

        public static string FormatBytes(long bytes)
        {
            if (bytes >= 1073741824L) return (bytes / 1073741824.0).ToString("0.0") + " GB";
            if (bytes >= 1048576L) return (bytes / 1048576.0).ToString("0.0") + " MB";
            if (bytes >= 1024L) return (bytes / 1024.0).ToString("0") + " KB";
            return bytes.ToString() + " B";
        }
    }
}

/* HotKeyHub 安装 / 卸载向导
   同一套页面支持两种运行方式：
   1) 打包后的安装程序通过 WebView2 宿主（window.chrome.webview）执行真实安装/卸载；
   2) 直接用浏览器打开时退化为演示模式，只用于预览界面。 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const mode = document.body.dataset.mode;
  const isUninstaller = mode === 'uninstall';
  const params = new URLSearchParams(location.search);
  const bridge = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const demo = !bridge || params.get('demo') === '1';
  const defpath = String.raw`D:\Apps\HotKeyHub`;
  const dataPathDefault = String.raw`%LOCALAPPDATA%\HotKeyHub`;
  const LANG_KEY = 'hotkeyhub-setup-language';

  const EN = {
    '热键管家 · HotKeyHub': 'HotKeyHub',
    '热键管家 · HotKeyHub 安装程序': 'HotKeyHub Setup',
    '热键管家 · HotKeyHub 卸载程序': 'HotKeyHub Uninstaller',
    'HotKeyHub 安装向导': 'HotKeyHub Setup Wizard',
    'HotKeyHub 卸载向导': 'HotKeyHub Uninstall Wizard',
    '切换语言': 'Switch language',
    '最小化': 'Minimize',
    '最大化': 'Maximize',
    '关闭窗口': 'Close window',
    '演示模式': 'Demo mode',
    '已取消，未做任何更改': 'Cancelled. No changes were made.',
    '操作失败。': 'Operation failed.',
    '无法读取安装信息。': 'Unable to read setup information.',
    '没有找到热键管家的安装信息，可能已经卸载。': 'HotKeyHub installation information was not found. It may already be uninstalled.',
    '无法开始安装。': 'Unable to start installation.',
    '无法开始卸载。': 'Unable to start uninstallation.',
    '欢迎使用 热键管家': 'Welcome to HotKeyHub',
    '轻松管理全局热键': 'Easily manage global hotkeys',
    '许可协议': 'License Agreement',
    '隐私政策': 'Privacy Policy',
    '取消': 'Cancel',
    '开始安装': 'Start Installation',
    '安装设置': 'Installation Settings',
    '更改…': 'Change…',
    '路径无效，请选择可写入的位置。': 'Invalid path. Choose a writable location.',
    '恢复默认位置': 'Restore default location',
    '创建桌面快捷方式': 'Create desktop shortcut',
    '上一步': 'Back',
    '安装': 'Install',
    '卸载开始后无法取消。': 'Uninstallation cannot be cancelled once started.',
    '安装完成': 'Installation Complete',
    '立即运行 热键管家': 'Launch HotKeyHub now',
    '打开安装目录': 'Open installation folder',
    '完成': 'Finish',
    '程序正在运行，请先关闭。': 'The program is running. Please close it first.',
    '关闭': 'Close',
    '返回设置': 'Back to Settings',
    '确定卸载 热键管家？': 'Uninstall HotKeyHub?',
    '删除程序文件、开始菜单项和快捷方式': 'Remove program files, Start menu items and shortcuts',
    '个人设置与数据保留': 'Personal settings and data are kept',
    '卸载': 'Uninstall',
    '卸载完成': 'Uninstallation Complete',
    '个人设置与数据已保留。': 'Personal settings and data have been kept.',
    '查看数据位置': 'View data location',
    '反馈问题': 'Send feedback',
    '卸载失败': 'Uninstallation Failed',
    '安装失败': 'Installation Failed',
    '操作未完成。': 'The operation did not complete.',
    '安装位置': 'Installation location',
    '关闭占用程序后可重试：': 'Close the program using these files and try again:',
    '复制路径': 'Copy path',
    '↻ 重试': '↻ Retry',
    '占用空间': 'Disk space',
    '即将完成…': 'Almost done…',
    '正在准备卸载…': 'Preparing uninstallation…',
    '正在准备安装…': 'Preparing installation…',
    '确定取消安装？': 'Cancel installation?',
    '确定取消卸载？': 'Cancel uninstallation?',
    '确定退出向导？': 'Exit the wizard?',
    '已写入的临时文件将被清理。': 'Temporary files already written will be removed.',
    '卸载开始后无法中途取消。': 'Uninstallation cannot be cancelled once it has started.',
    '继续': 'Continue',
    '确认取消': 'Confirm Cancel',
    '退出': 'Exit',
    '演示模式：不会真正启动程序': 'Demo mode: the program will not actually launch',
    '程序已关闭（演示）': 'Program closed (demo)',
    '无法关闭程序，请手动退出后重试': 'Unable to close the program. Exit it manually and try again.',
    '演示模式：安装已取消': 'Demo mode: installation cancelled',
    '正在取消安装…': 'Cancelling installation…',
    '已停止卸载': 'Uninstallation stopped',
    '选择安装位置': 'Choose installation location',
    '演示模式：输入安装路径。': 'Demo mode: enter an installation path.',
    '文件夹路径': 'Folder path',
    '选择文件夹': 'Select Folder',
    '安装路径已复制': 'Installation path copied',
    '复制失败': 'Copy failed',
    '安装目录': 'Installation folder',
    '演示模式': 'Demo mode',
    '保留的数据位置': 'Kept data location',
    '许可协议见官网产品页。': 'See the product page for the License Agreement.',
    '隐私政策见官网。': 'See the official website for the Privacy Policy.',
    '正在解压文件…': 'Extracting files…',
    '正在创建快捷方式…': 'Creating shortcuts…',
    '正在写入卸载信息…': 'Writing uninstall information…',
    '正在删除文件…': 'Removing files…',
    '正在清理快捷方式…': 'Cleaning up shortcuts…',
    '正在移除卸载信息…': 'Removing uninstall information…',
    '文件被占用，请关闭相关程序后重试。': 'The file is in use. Close the related program and try again.'
  };

  let savedLang = null;
  try { savedLang = localStorage.getItem(LANG_KEY); } catch (error) {}
  const initialLang = params.get('lang') === 'en' ? 'en' : params.get('lang') === 'zh' ? 'zh' : (savedLang === 'en' || savedLang === 'zh' ? savedLang : 'zh');
  const t = text => (state.lang === 'en' ? (Object.prototype.hasOwnProperty.call(EN, text) ? EN[text] : text) : text);

  const state = {
    lang: initialLang,
    version: '0.1.1',
    page: isUninstaller ? 'confirm' : 'welcome',
    path: defpath,
    defaultPath: defpath,
    dataPath: dataPathDefault,
    neededText: '—',
    freeText: '—',
    installed: false,
    running: false,
    runningMode: '',
    desktop: true,
    launch: true,
    progress: 0,
    phase: '',
    error: null,
    errorCode: '',
    minimized: false,
    maximized: false,
    closed: false,
    modal: null,
    jobRunning: false,
    locked: false
  };
  let demoRunning = params.get('running') === '1';
  let demoFail = params.get('fail') === '1';
  let timer = null;
  let previousFocus = null;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const btn = (text, action, type = '', disabled = false) => '<button class="btn ' + type + '" data-action="' + action + '" ' + (disabled ? 'disabled' : '') + '>' + text + '</button>';
  const link = (text, action) => '<button class="link" data-action="' + action + '">' + text + '</button>';
  const artBox = k => '<div class="artwrap">' + art(k) + '</div>';
  const brand = () => '<div class="brandrow">' + logo() + '<span class="brandname">' + esc(t('热键管家 · HotKeyHub')) + '</span><span class="version">' + esc(state.version) + '</span></div>';
  const footer = (left, right) => '<div class="footer">' + left + '<div class="spacer"></div>' + right + '</div>';
  const activeJob = () => state.page === 'installing' || state.page === 'removing';
  const locked = () => state.locked;
  const canSwitchLanguage = () => !activeJob() && !locked();

  function applyDocumentLanguage() {
    document.documentElement.lang = state.lang === 'en' ? 'en' : 'zh-CN';
    document.title = t(isUninstaller ? '热键管家 · HotKeyHub 卸载程序' : '热键管家 · HotKeyHub 安装程序');
    const win = document.getElementById('window');
    if (win) win.setAttribute('aria-label', t(isUninstaller ? 'HotKeyHub 卸载向导' : 'HotKeyHub 安装向导'));
  }

  function setLanguage(lang) {
    const next = lang === 'en' ? 'en' : 'zh';
    if (state.lang === next) return;
    state.lang = next;
    try { localStorage.setItem(LANG_KEY, next); } catch (error) {}
    applyDocumentLanguage();
    if (!demo) rpc('setLanguage', { lang: next });
    render();
  }

  /* ---------------- WebView2 宿主通讯 ---------------- */
  let seq = 0;
  const pending = new Map();
  function rpc(cmd, args = {}) {
    if (!bridge) return Promise.resolve({ ok: false, error: t('演示模式') });
    return new Promise(resolve => {
      const id = ++seq;
      pending.set(id, resolve);
      bridge.postMessage({ id, cmd, args });
    });
  }
  if (bridge) {
    bridge.addEventListener('message', e => {
      const msg = e.data;
      if (!msg) return;
      if (msg.event) { handleEvent(msg); return; }
      if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    });
  }

  function handleEvent(msg) {
    if (msg.event === 'window.state') {
      state.maximized = !!(msg.data && msg.data.maximized);
      render();
      return;
    }
    if (msg.event === 'progress') {
      state.progress = Math.max(0, Math.min(100, Number(msg.data.percent) || 0));
      state.phase = msg.data.text || '';
      if (state.progress >= 82) state.locked = true;
      updateProgressDom();
      return;
    }
    if (msg.event === 'install.done') { state.jobRunning = false; state.progress = 100; go('installed'); return; }
    if (msg.event === 'uninstall.done') { state.jobRunning = false; state.progress = 100; go('removed'); return; }
    if (msg.event === 'install.failed' || msg.event === 'uninstall.failed') {
      state.jobRunning = false;
      state.locked = false;
      const data = msg.data || {};
      if (data.code === 'E_RUNNING') {
        const forUninstall = msg.event === 'uninstall.failed';
        state.running = true;
        state.runningMode = forUninstall ? 'uninstall' : 'install';
        go(forUninstall ? 'running' : 'install-running');
        return;
      }
      if (data.code === 'E_CANCELLED') { state.progress = 0; toast(t('已取消，未做任何更改')); go(isUninstaller ? 'confirm' : 'settings'); return; }
      state.error = data.message || t('操作失败。');
      state.errorCode = data.code || '';
      go('failed');
    }
  }

  applyDocumentLanguage();

  /* ---------------- 初始化 ---------------- */
  if (!demo) {
    rpc('ready', { dpr: window.devicePixelRatio || 1, lang: state.lang }).then(res => {
      if (!res.ok || !res.data) { state.error = res.error || t('无法读取安装信息。'); state.page = 'failed'; render(); return; }
      const d = res.data;
      state.version = d.version || state.version;
      state.path = d.installPath || d.defaultPath || defpath;
      state.defaultPath = d.defaultPath || defpath;
      state.dataPath = d.dataPath || dataPathDefault;
      state.neededText = d.neededText || state.neededText;
      state.freeText = d.freeText || state.freeText;
      state.installed = !!d.installed;
      state.running = !!d.running;
      state.desktop = !!d.desktopShortcut;
      if (isUninstaller && !savedLang && (d.language === 'zh' || d.language === 'en') && d.language !== state.lang) {
        state.lang = d.language;
        applyDocumentLanguage();
        rpc('setLanguage', { lang: state.lang });
      }
      if (isUninstaller && !state.installed) {
        state.error = t('没有找到热键管家的安装信息，可能已经卸载。');
        state.page = 'failed';
      }
      render();
    });
  } else {
    state.running = demoRunning;
    state.neededText = '254.1 MB';
    state.freeText = '118.9 GB';
    state.installed = isUninstaller;
    render();
  }

  /* ---------------- 渲染 ---------------- */
  function go(next) {
    clearInterval(timer);
    timer = null;
    state.page = next;
    state.modal = null;
    state.minimized = false;
    if (next !== 'installing' && next !== 'removing') { state.locked = false; state.jobRunning = false; }
    render();
  }

  function render() {
    const win = $('#window');
    if (!win) return;
    win.hidden = state.closed;
    win.className = 'window' + (state.minimized ? ' minimized' : '') + (state.maximized ? ' maximized' : '');
    document.body.classList.toggle('maximized', state.maximized);
    if (state.closed) { win.innerHTML = ''; return; }
    const langLabel = state.lang === 'zh' ? 'English' : '中文';
    const langButton = canSwitchLanguage()
      ? '<button class="langswitch" type="button" data-action="toggleLang" title="' + esc(t('切换语言')) + '" aria-label="' + esc(t('切换语言')) + '">' + langLabel + '</button>'
      : '<span></span>';
    const bar = '<div class="titlebar">' + langButton +
      '<div class="wincontrols">' +
      '<button data-action="min" aria-label="' + esc(t('最小化')) + '"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h8"/></svg></button>' +
      '<button data-action="max" aria-label="' + esc(t('最大化')) + '"><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.25" y="2.25" width="7.5" height="7.5" rx=".5"/></svg></button>' +
      '<button data-action="closewin" aria-label="' + esc(t('关闭窗口')) + '" ' + (locked() ? 'disabled' : '') + '><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg></button>' +
      '</div></div>';

    let content = '', foot = '';
    if (state.page === 'welcome') {
      content = brand() +
        '<div class="welcome-mid"><div class="split"><div class="welcome-copy"><h1>' + esc(t('欢迎使用 热键管家')) + '</h1><p class="lead">' + esc(t('轻松管理全局热键')) + '</p></div>' + artBox('tile') + '</div></div>';
      foot = footer('<span class="legal">' + link(t('许可协议'), 'license') + ' / ' + link(t('隐私政策'), 'privacy') + '</span>',
        btn(t('取消'), 'cancel') + btn(t('开始安装'), 'jump:settings', 'primary'));
    }

    if (state.page === 'settings') {
      content = '<div class="mid"><div class="settings-card">' +
        '<h1>' + esc(t('安装设置')) + '</h1>' +
        '<div class="fieldrow">' + icon('folder') +
        '<input class="pathinput" id="path" spellcheck="false" value="' + esc(state.path) + '">' +
        '<button class="btn" data-action="browse">' + esc(t('更改…')) + '</button></div>' +
        '<div class="error" id="patherror" hidden>' + esc(t('路径无效，请选择可写入的位置。')) + '</div>' +
        '<div class="storage"><span>' + esc(state.lang === 'en' ? 'Required ' + state.neededText + ' | Available ' + state.freeText : '所需 ' + state.neededText + '　 |　 可用 ' + state.freeText) + '</span>' + link(t('恢复默认位置'), 'restore') + '</div>' +
        '<label class="check"><input id="desktop" type="checkbox" ' + (state.desktop ? 'checked' : '') + '>' + esc(t('创建桌面快捷方式')) + '</label>' +
        '</div></div>';
      foot = footer(btn(t('上一步'), 'jump:welcome'), btn(t('取消'), 'cancel') + btn(t('安装'), 'install', 'primary', !validPath()));
    }

    if (state.page === 'installing' || state.page === 'removing') {
      const un = state.page === 'removing';
      content = '<div class="mid"><h1>' + esc(t('热键管家 · HotKeyHub')) + '</h1><div class="split reverse" style="margin-top:26px">' + artBox(un ? 'bin' : 'box') +
        '<div id="progresscontent" aria-live="polite">' + progressBlock(un) + '</div></div></div>';
      foot = '<div class="footer">' +
        (un ? '<div id="jobnote" class="note" style="flex:1">' + icon('info') + esc(t('卸载开始后无法取消。')) + '</div>' : '<div class="spacer"></div>') +
        '<button id="jobcancel" class="btn" data-action="cancel" ' + (un || locked() ? 'disabled' : '') + '>' + esc(t('取消')) + '</button></div>';
    }

    if (state.page === 'installed') {
      content = '<div class="mid"><div class="result-solo">' +
        '<div class="successmark">' + icon('check') + '</div>' +
        '<h1>' + esc(t('安装完成')) + '</h1><p class="lead">' + esc(t('热键管家 · HotKeyHub')) + ' ' + esc(state.version) + '</p>' +
        '<div class="completionlinks">' +
        '<label class="check"><input id="launch" type="checkbox" ' + (state.launch ? 'checked' : '') + '>' + esc(t('立即运行 热键管家')) + '</label>' +
        link(icon('folder') + ' ' + esc(t('打开安装目录')), 'openInstall') + '</div></div></div>';
      foot = footer('', btn(t('完成'), 'finishInstall', 'primary'));
    }

    if (state.page === 'install-running') {
      content = brand() +
        '<div class="mid"><div class="split"><div>' + infoPanel() +
        '<div class="warn in-column">' + icon('alert') + '<span>' + esc(t('程序正在运行，请先关闭。')) + '</span><div class="spacer"></div>' +
          btn(t('关闭'), 'closeRunning', 'primary') + '</div></div>' + artBox('box') + '</div></div>';
      foot = footer('', btn(t('返回设置'), 'jump:settings'));
    }

    if (state.page === 'confirm' || state.page === 'running') {
      const run = state.page === 'running';
      content = brand() +
        '<div class="mid"><div class="split"><div><h1>' + esc(t('确定卸载 热键管家？')) + '</h1>' +
        '<div class="lineitem">' + icon('trash') + esc(t('删除程序文件、开始菜单项和快捷方式')) + '</div>' +
        '<div class="lineitem">' + icon('check') + esc(t('个人设置与数据保留')) + '</div>' +
        infoPanel() + '</div>' + artBox('bin') + '</div></div>' +
        (run ? '<div class="warn">' + icon('alert') + '<span>' + esc(t('程序正在运行，请先关闭。')) + '</span><div class="spacer"></div>' +
          btn(t('关闭'), 'closeRunning', 'primary') + '</div>' : '');
      foot = footer('', btn(t('取消'), 'cancel') + btn(icon('trash') + ' ' + esc(t('卸载')), 'uninstall', 'danger', run));
    }

    if (state.page === 'removed') {
      content = '<div class="mid"><div class="result-solo">' +
        '<div class="successmark">' + icon('check') + '</div>' +
        '<h1>' + esc(t('卸载完成')) + '</h1><p class="lead">' + esc(t('个人设置与数据已保留。')) + '</p>' +
        '<div class="completionlinks">' +
        link(icon('folder') + ' ' + esc(t('查看数据位置')), 'openData') + link(icon('chat') + ' ' + esc(t('反馈问题')), 'feedback') + '</div></div></div>';
      foot = footer('', btn(t('完成'), 'finish', 'primary'));
    }

    if (state.page === 'failed') {
      content = brand() +
        '<div class="mid"><div class="split"><div><div class="errorhead">' + icon('x') + '<h1>' + esc(t(isUninstaller ? '卸载失败' : '安装失败')) + '</h1></div>' +
        '<p class="lead" style="margin-top:14px">' + esc(state.error || t('操作未完成。')) + '</p>' +
        '<div class="panel"><b>' + esc(t('安装位置')) + '</b><p style="font-size:13px;margin:10px 0 0">' + esc(t('关闭占用程序后可重试：')) + '</p>' +
        '<div class="copyline">' + icon('folder') + esc(state.path) +
        '<button data-action="copyPath" aria-label="' + esc(t('复制路径')) + '">' + icon('copy') + '</button></div></div></div>' +
        artBox('error') + '</div></div>';
      foot = footer('', btn(t('关闭'), 'finish', '') +
        (isUninstaller ? btn(t('↻ 重试'), 'retry', 'primary') : btn(t('返回设置'), 'jump:settings', 'primary')));
    }

    win.innerHTML = bar + '<div class="body">' + waves() + '<div class="maincontent maincol">' + content + '</div>' + foot + '</div>';
    if (state.page === 'settings') validatePath();
    if (state.modal) renderModal();
  }

  function infoPanel() {
    return '<div class="panel"><div class="infoRow">' + icon('folder') + '<b>' + esc(t('安装位置')) + '</b><span class="pathText">' + esc(state.path) + '</span></div>' +
      '<div class="infoRow">' + icon('disk') + '<b>' + esc(t('占用空间')) + '</b><span>' + esc(state.neededText) + '</span></div></div>';
  }

  function progressBlock(un) {
    const fallback = un ? '正在准备卸载…' : '正在准备安装…';
    const text = locked() ? t('即将完成…') : (state.phase ? state.phase : t(fallback));
    return '<h2 id="actiontext" style="font-size:20px;margin:0 0 8px">' + esc(text) + '</h2>' +
      '<div class="progressrow"><div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + state.progress + '">' +
      '<div class="fill" style="width:' + state.progress + '%"></div></div><span class="pct">' + state.progress + '%</span></div>';
  }

  function updateProgressDom() {
    const box = $('#progresscontent');
    if (box) box.innerHTML = progressBlock(state.page === 'removing');
    const cancel = $('#jobcancel');
    if (cancel) cancel.disabled = state.page === 'removing' || locked();
  }

  function validatePath() {
    const input = $('#path');
    if (!input) return;
    state.path = input.value;
    const ok = validPath();
    input.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    const error = $('#patherror');
    if (error) error.hidden = ok;
    const install = $('[data-action=install]');
    if (install) install.disabled = !ok;
  }

  function validPath() {
    const p = String(state.path).trim();
    if (!p) return false;
    if (!/^(?:[a-z]:\\|%LOCALAPPDATA%\\)/i.test(p)) return false;
    if (/[<>:"|?*]/.test(p.slice(2))) return false;
    if (/^c:\\(?:windows|program files(?: \(x86\))?)(?:\\|$)/i.test(p)) return false;
    return true;
  }

  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.style.display = 'none'; }, 3000);
  }

  /* ---------------- 对话框 ---------------- */
  function showModal(title, body, actions) {
    previousFocus = document.activeElement;
    state.modal = { title, body, actions };
    renderModal();
  }
  function renderModal() {
    if (!state.modal) { $('#modalroot').innerHTML = ''; return; }
    const m = state.modal;
    $('#modalroot').innerHTML = '<div class="modalback"><section class="modal" role="dialog" aria-modal="true" aria-label="' + esc(m.title) + '">' +
      '<h2>' + m.title + '</h2>' + m.body + '<div class="footer">' + m.actions + '</div></section></div>';
    setTimeout(() => $('#modalroot input, #modalroot textarea, #modalroot button')?.focus(), 0);
  }
  function dismiss() {
    state.modal = null;
    renderModal();
    previousFocus?.focus();
  }

  /* ---------------- 动作 ---------------- */
  function cancel() {
    if (state.closed || locked()) return;
    if (activeJob()) {
      const un = state.page === 'removing';
      showModal(t(un ? '确定取消卸载？' : '确定取消安装？'),
        '<p>' + esc(t(un ? '卸载开始后无法中途取消。' : '已写入的临时文件将被清理。')) + '</p>',
        btn(t('继续'), 'dismiss') + btn(t('确认取消'), 'abort', 'danger'));
    } else if (state.page === 'installed' || state.page === 'removed' || state.page === 'failed') {
      closeWizard();
    } else {
      showModal(t('确定退出向导？'), '', btn(t('继续'), 'dismiss') + btn(t('退出'), 'finish', 'primary'));
    }
  }

  function closeWizard() {
    clearInterval(timer);
    timer = null;
    state.closed = true;
    dismiss();
    render();
    if (!demo) rpc(isUninstaller ? 'uninstall.finish' : 'install.finish', { launch: false });
  }

  function startInstall() {
    if (!validPath()) return;
    state.path = state.path.trim();
    state.error = null;
    state.progress = 0;
    state.phase = t('正在准备安装…');
    state.locked = false;
    state.jobRunning = true;
    go('installing');
    if (demo) { startDemoJob('install'); return; }
    rpc('install.start', { path: state.path, desktop: state.desktop, lang: state.lang }).then(res => {
      if (!res.ok) {
        state.jobRunning = false;
        state.error = res.error || t('无法开始安装。');
        go('failed');
      }
    });
  }

  function startUninstall() {
    state.error = null;
    state.progress = 0;
    state.phase = t('正在准备卸载…');
    state.locked = false;
    state.jobRunning = true;
    go('removing');
    if (demo) { startDemoJob('uninstall'); return; }
    rpc('uninstall.start', { lang: state.lang }).then(res => {
      if (!res.ok) {
        state.jobRunning = false;
        state.error = res.error || t('无法开始卸载。');
        go('failed');
      }
    });
  }

  function startDemoJob(kind) {
    let fakeFail = demoFail && kind === 'uninstall';
    clearInterval(timer);
    timer = setInterval(() => {
      if (state.modal) return;
      state.progress = Math.min(100, state.progress + 3);
      state.phase = kind === 'install'
        ? t(state.progress < 80 ? '正在解压文件…' : state.progress < 90 ? '正在创建快捷方式…' : '正在写入卸载信息…')
        : t(state.progress < 20 ? '正在准备卸载…' : state.progress < 70 ? '正在删除文件…' : state.progress < 90 ? '正在清理快捷方式…' : '正在移除卸载信息…');
      if (fakeFail && state.progress >= 50) { fakeFail = false; clearInterval(timer); state.error = t('文件被占用，请关闭相关程序后重试。'); state.errorCode = 'E_LOCKED'; go('failed'); return; }
      if (state.progress >= 100) { clearInterval(timer); go(kind === 'install' ? 'installed' : 'removed'); return; }
      if (state.progress >= 82) state.locked = true;
      updateProgressDom();
    }, 220);
  }

  /* ---------------- 事件绑定 ---------------- */
  document.addEventListener('input', e => {
    if (e.target.id === 'path') validatePath();
    if (e.target.id === 'desktop') state.desktop = e.target.checked;
    if (e.target.id === 'launch') state.launch = e.target.checked;
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    const a = b.dataset.action;
    if (a.startsWith('jump:')) { go(a.slice(5)); return; }
    switch (a) {
      case 'toggleLang':
        setLanguage(state.lang === 'zh' ? 'en' : 'zh');
        break;
      case 'min':
        if (demo) { state.minimized = !state.minimized; render(); } else rpc('window.minimize');
        break;
      case 'max':
        if (demo) { state.maximized = !state.maximized; state.minimized = false; render(); }
        else rpc('window.maximize').then(res => { state.maximized = !!(res.ok && res.data); render(); });
        break;
      case 'closewin':
      case 'cancel': cancel(); break;
      case 'dismiss': dismiss(); break;
      case 'finish': closeWizard(); break;
      case 'finishInstall':
        if (demo) { state.closed = true; clearInterval(timer); render(); toast(t('演示模式：不会真正启动程序')); return; }
        rpc('install.finish', { launch: state.launch }).then(() => { state.closed = true; render(); });
        return;
      case 'install': startInstall(); break;
      case 'uninstall':
        if (state.running || demoRunning) { state.runningMode = 'uninstall'; demoRunning = true; go('running'); }
        else startUninstall();
        break;
      case 'closeRunning': {
        const resumeInstall = state.page === 'install-running' || state.runningMode === 'install';
        demoRunning = false; state.running = false;
        if (demo) { toast(t('程序已关闭（演示）')); go(resumeInstall ? 'settings' : 'confirm'); return; }
        rpc('app.closeRunning').then(res => {
          if (!res.ok || res.data === false) { toast(t('无法关闭程序，请手动退出后重试')); return; }
          if (resumeInstall) startInstall(); else startUninstall();
        });
        break;
      }
      case 'abort':
        dismiss(); clearInterval(timer);
        if (state.page === 'installing') {
          if (demo) { toast(t('演示模式：安装已取消')); go('settings'); return; }
          rpc('install.cancel').then(() => { toast(t('正在取消安装…')); });
        } else { go('confirm'); toast(t('已停止卸载')); }
        break;
      case 'restore': state.path = state.defaultPath; render(); break;
      case 'browse':
        if (demo) { showModal(t('选择安装位置'), '<p>' + esc(t('演示模式：输入安装路径。')) + '</p><input id="browsepath" value="' + esc(state.path) + '" aria-label="' + esc(t('文件夹路径')) + '">', btn(t('取消'), 'dismiss') + btn(t('选择文件夹'), 'choose', 'primary')); }
        else rpc('browse', { path: state.path, lang: state.lang }).then(res => {
          if (!res.ok || !res.data) return;
          state.path = res.data; render();
        });
        break;
      case 'choose': state.path = $('#browsepath').value; dismiss(); render(); break;
      case 'retry':
        demoFail = false;
        if (isUninstaller) startUninstall(); else go('settings');
        break;
      case 'copyPath':
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(state.path).then(() => toast(t('安装路径已复制'))).catch(() => toast(t('复制失败')));
        else toast(t('复制失败'));
        break;
      case 'openInstall':
        if (demo) { showModal(t('安装目录'), '<p>' + esc(t('演示模式')) + '</p><input readonly value="' + esc(state.path) + '">', btn(t('关闭'), 'dismiss', 'primary')); return; }
        rpc('shell.open', { path: state.path });
        break;
      case 'openData':
        if (demo) { showModal(t('保留的数据位置'), '<p>' + esc(t('演示模式')) + '</p><input readonly value="' + esc(state.dataPath) + '">', btn(t('关闭'), 'dismiss', 'primary')); return; }
        rpc('shell.open', { path: state.dataPath });
        break;
      case 'license':
      case 'privacy':
        if (demo) { showModal(t(a === 'license' ? '许可协议' : '隐私政策'), '<p>' + esc(t(a === 'license' ? '许可协议见官网产品页。' : '隐私政策见官网。')) + '</p>', btn(t('关闭'), 'dismiss', 'primary')); return; }
        rpc('shell.url', { url: 'https://lumaforge.cn/products/hotkeyhub' });
        break;
      case 'feedback':
        if (demo) { showModal(t('反馈问题'), '<p>' + esc(t('演示模式')) + '</p>', btn(t('关闭'), 'dismiss', 'primary')); return; }
        rpc('shell.url', { url: 'https://lumaforge.cn/products/hotkeyhub' });
        break;
      default: break;
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (state.modal) dismiss(); else cancel(); }
    if (e.key === 'Tab' && state.modal) {
      const list = [...$('#modalroot').querySelectorAll('button,input,textarea')];
      if (!list.length) return;
      if (e.shiftKey && document.activeElement === list[0]) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === list[list.length - 1]) { e.preventDefault(); list[0].focus(); }
    }
  });

  /* 窗口拖动与边缘缩放（仅真实安装器） */
  if (!demo) {
    document.addEventListener('pointerdown', e => {
      if (e.button === 0) rpc('window.focus');
    }, true);
    document.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      if (e.target.closest('button,input,textarea,select,a')) return;
      const w = window.innerWidth, h = window.innerHeight, edge = 8;
      const x = e.clientX, y = e.clientY;
      if (x <= edge || x >= w - edge || y <= edge || y >= h - edge) {
        const dir = (y <= edge ? 'top' : y >= h - edge ? 'bottom' : '') + (x <= edge ? 'left' : x >= w - edge ? 'right' : '');
        if (dir) { rpc('window.drag', { mode: dir }); e.preventDefault(); }
        return;
      }
      if (e.target.closest('.titlebar')) rpc('window.drag', { mode: 'move' });
    });
    document.addEventListener('dblclick', e => {
      if (e.target.closest('.titlebar') && !e.target.closest('button'))
        rpc('window.maximize').then(res => { state.maximized = !!(res.ok && res.data); render(); });
    });
  }

  render();
})();
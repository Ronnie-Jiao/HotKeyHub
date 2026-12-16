// HotKeyHub 图标共用 24 × 24 网格。颜色由宿主决定，accent 标记强调笔画，wash 标记浅色底。
(() => {
  const artwork = {
    // 导航、查找与检测
    keyboard: '<rect class="wash" x="2" y="4.75" width="20" height="14.5" rx="3.25"/><path d="M5.7 9h.15m3.95 0h.15m3.95 0h.15m3.95 0h.15M5.7 12.35h.15m3.95 0h.15m3.95 0h.15m3.95 0h.15"/><path class="accent" d="M8.3 15.65h7.4"/>',
    scan: '<path d="M3 8V5.8A2.8 2.8 0 0 1 5.8 3H8m8 0h2.2A2.8 2.8 0 0 1 21 5.8V8m0 8v2.2a2.8 2.8 0 0 1-2.8 2.8H16m-8 0H5.8A2.8 2.8 0 0 1 3 18.2V16"/><path class="accent" d="M2.5 12h5.1l2.8-5.1 3.3 10.2 2.7-5.1h5.1"/>',
    history: '<path d="M3.2 9a9.15 9.15 0 1 1 .25 6.75M3 4.7V9h4.3"/><path class="accent" d="M12 7.3V12l3.4 2"/>',
    calendar: '<rect class="wash" x="3" y="4.75" width="18" height="16.5" rx="3"/><path d="M3 9.25h18M8 2.5v4.5m8-4.5v4.5"/><path class="accent" d="M7.5 13h.1m4.4 0h.1m4.4 0h.1M7.5 17h.1m4.4 0h.1"/>',
    chart: '<path d="M3.5 3.5v17h17"/><path class="accent" d="M7.5 16V11m4.5 5V7m4.5 9v-3.5"/>',
    bulb: '<path class="wash" d="M9.2 17.5h5.6v2.1a1.6 1.6 0 0 1-1.6 1.6h-2.4a1.6 1.6 0 0 1-1.6-1.6Z"/><path d="M8.1 14.7a6.4 6.4 0 1 1 7.8 0c-.8.6-1.25 1.5-1.25 2.8H9.35c0-1.3-.45-2.2-1.25-2.8Z"/><path class="accent" d="M9.5 20.2h5"/>',
    sliders: '<path d="M2.8 6.75h3.1m5.2 0h10.1M2.8 17.25h10.1m5.2 0h3.1"/><g class="accent"><circle cx="8.5" cy="6.75" r="2.6"/><circle cx="15.5" cy="17.25" r="2.6"/></g>',
    gear: '<path class="wash" d="M9.4 3.1a3 3 0 0 1 5.2 0l.5.9 1-.2a3 3 0 0 1 3.4 3.9l-.3 1 .8.6a3 3 0 0 1 0 4.6l-.8.6.3 1a3 3 0 0 1-3.4 3.9l-1-.2-.5.9a3 3 0 0 1-5.2 0l-.5-.9-1 .2a3 3 0 0 1-3.4-3.9l.3-1-.8-.6a3 3 0 0 1 0-4.6l.8-.6-.3-1a3 3 0 0 1 3.4-3.9l1 .2Z"/><circle class="accent" cx="12" cy="12" r="3.1"/>',
    info: '<circle class="wash" cx="12" cy="12" r="9.25"/><path class="accent" d="M10.9 11h1.35v5.3m-1.45 0h3.1"/><circle class="solid" cx="12" cy="7.6" r="1.15"/>',
    search: '<circle class="wash" cx="10.4" cy="10.4" r="7.25"/><path class="accent" d="m15.7 15.7 5.15 5.15"/>',
    refresh: '<path d="M20.7 9a9.15 9.15 0 0 0-15.4-3.1L3 8.5m0-5v5h5"/><path class="accent" d="M3.3 15a9.15 9.15 0 0 0 15.4 3.1l2.3-2.6m0 5v-5h-5"/>',
    play: '<path class="wash" d="M6.5 5.2c0-1.2 1.3-1.9 2.3-1.3l11 6.8a1.53 1.53 0 0 1 0 2.6l-11 6.8c-1 .6-2.3-.1-2.3-1.3Z"/>',
    pause: '<path stroke-width="3.3" d="M8 5.25v13.5m8-13.5v13.5"/>',
    retry: '<path d="M3.5 10a8.7 8.7 0 1 1 1.9 7.7"/><path class="accent" d="M3.4 4.9V10h5.1"/>',
    erase: '<path class="wash" d="m4 16.5-1-1a2.25 2.25 0 0 1 0-3.2L12.2 3a2.25 2.25 0 0 1 3.2 0l5.5 5.5a2.25 2.25 0 0 1 0 3.2L12.6 20H7.5Z"/><path class="accent" d="m7.1 8.3 8.6 8.6M12 20h9"/>',
    backspace: '<path d="M9.3 5h10.2A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5H9.3a3 3 0 0 1-2.2-1L2 12l5.1-6a3 3 0 0 1 2.2-1Z"/><path class="accent" d="m11.7 9.7 4.6 4.6m0-4.6-4.6 4.6"/>',
    'arrow-left': '<path d="M20 12H4m7-7-7 7 7 7"/>',
    'arrow-up': '<path d="M12 20V4m-7 7 7-7 7 7"/>',
    'arrow-right': '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    'arrow-down': '<path d="M12 4v16m-7-7 7 7 7-7"/>',
    'chevron-left': '<path d="m14.5 5.75-6.25 6.25 6.25 6.25"/>',
    'chevron-right': '<path d="m9.5 5.75 6.25 6.25-6.25 6.25"/>',
    'chevron-down': '<path d="m5.75 9.5 6.25 6.25 6.25-6.25"/>',

    // 详情、常用操作与偏好设置
    unlink: '<path d="m10 7.1 2.3-2.35a4.95 4.95 0 0 1 7 7l-2.4 2.3M14 16.9l-2.3 2.35a4.95 4.95 0 0 1-7-7l2.4-2.3"/><path class="accent" d="M3 3l3.5 3.5m11 11L21 21"/>',
    edit: '<path class="wash" d="m4.2 14.8 11.1-11a2.9 2.9 0 0 1 4.1 0l.8.8a2.9 2.9 0 0 1 0 4.1l-11 11-6 1.1Z"/><path class="accent" d="m13.7 5.5 4.8 4.8M13 20.75h8"/>',
    folder: '<path d="M2.5 16.6V6.2A2.2 2.2 0 0 1 4.7 4h4.6l2.6 2.6h6.6a2.3 2.3 0 0 1 2.3 2.3v1.25"/><path class="wash" d="M2.7 17.2 4.5 12a2.5 2.5 0 0 1 2.4-1.8h13.4a1.65 1.65 0 0 1 1.6 2.1l-1.8 5.9a2.5 2.5 0 0 1-2.4 1.8H4.8a2.2 2.2 0 0 1-2.1-2.8Z"/>',
    copy: '<path class="accent" d="M14.8 4.7c0-1.3-1-2.2-2.3-2.2H5.2a2.7 2.7 0 0 0-2.7 2.7v7.3c0 1.3.9 2.3 2.2 2.3"/><rect class="wash" x="7.75" y="7.75" width="13.75" height="13.75" rx="2.7"/>',
    details: '<rect class="wash" x="3.75" y="2.75" width="16.5" height="18.5" rx="3"/><path class="accent" d="M8 7.8h8M8 12h8m-8 4.2h4.5"/>',
    list: '<path d="M8.5 5.5H21m-12.5 6.5H21m-12.5 6.5H21"/><path class="accent" stroke-width="2.8" d="M3.6 5.5h.1m-.1 6.5h.1m-.1 6.5h.1"/>',
    locate: '<circle cx="12" cy="12" r="7.4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><circle class="solid" cx="12" cy="12" r="2.4"/>',
    actions: '<path class="wash" d="m9 9 12 4.5-5 2.5-2.5 5Z"/><path class="accent" d="M9 2.5v2.2M2.5 9h2.2M4 4l1.6 1.6M14 4l-1.6 1.6M4 14l1.6-1.6"/>',
    monitor: '<rect class="wash" x="2.25" y="3.5" width="19.5" height="13.75" rx="2.8"/><path class="accent" d="M12 17.5v3M8 20.5h8"/>',
    shield: '<path class="wash" d="M12 2.25c2.9 1.9 5.4 2.6 8.1 3.25v5.4c0 5-3 8.6-8.1 10.85C6.9 19.5 3.9 15.9 3.9 10.9V5.5C6.6 4.85 9.1 4.15 12 2.25Z"/><path class="accent" d="m8.5 11.8 2.45 2.45 4.65-4.65"/>',
    external: '<path d="M10 4H6.4A2.4 2.4 0 0 0 4 6.4v11.2A2.4 2.4 0 0 0 6.4 20h11.2a2.4 2.4 0 0 0 2.4-2.4V14"/><path class="accent" d="M10 14 20.5 3.5m-6.5 0h6.5V10"/>',
    flask: '<path d="M9.4 3v6l-6 9.1A1.9 1.9 0 0 0 5 21h14a1.9 1.9 0 0 0 1.6-2.9l-6-9.1V3M7.7 3h8.6"/><path class="accent" d="M7 13.5h10"/>',
    download: '<path d="M3.5 15.5v2.3a2.7 2.7 0 0 0 2.7 2.7h11.6a2.7 2.7 0 0 0 2.7-2.7v-2.3"/><path class="accent" d="M12 3v12m-4.75-4.75L12 15l4.75-4.75"/>',
    license: '<path d="M10 21H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3h10A2.5 2.5 0 0 1 19 5.5V8M8 7h6m-6 4h2"/><g class="accent"><circle cx="16.5" cy="14" r="3.8"/><path d="M14 17v4.5l2.5-1.7 2.5 1.7V17"/></g>',
    github: '<path fill="currentColor" stroke="none" d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z"/>',
    bug: '<path d="M8 2.5 9.9 4.4M16 2.5l-1.9 1.9M9 7.1V6a3 3 0 1 1 6 0v1.1"/><path class="wash" d="M12 20.5c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6Z"/><path class="accent" d="M12 20.5v-9M6.5 9.2C4.6 9 3 7.3 3 5.2m3 7.9H2m4.5 5C4.6 18.4 3 20.1 3 22m14.5-13c1.9-.2 3.5-1.9 3.5-4m-3 7.9H22m-4.5 5c1.9.2 3.5 1.9 3.5 4"/>',
    qrcode: '<rect class="wash" x="3" y="3" width="7" height="7" rx="1.2"/><rect class="wash" x="14" y="3" width="7" height="7" rx="1.2"/><rect class="wash" x="3" y="14" width="7" height="7" rx="1.2"/><rect class="accent" x="14" y="14" width="3" height="3"/><path class="accent" d="M18.5 14v1.5M21 14v2.5M14 18.5v2.5M17 18.5h1.5V21M20.5 18.5H21V21"/>',
    users: '<circle class="wash" cx="9" cy="8" r="4"/><path d="M2.5 20.5v-1.6a4.4 4.4 0 0 1 4.4-4.4h4.2a4.4 4.4 0 0 1 4.4 4.4v1.6"/><path class="accent" d="M16.5 4.5a3.6 3.6 0 0 1 0 7M18 14.8a4.2 4.2 0 0 1 3.5 4.2v1.5"/>',
    bulb: '<path class="wash" d="M15 14.2c.2-1 .8-1.8 1.5-2.6 1-1 1.5-2.2 1.5-3.6A6 6 0 0 0 6 8c0 1.4.5 2.6 1.5 3.6.7.8 1.3 1.6 1.5 2.6Z"/><path class="accent" d="M9 17.8h6M10 21h4"/>',

    // 状态与窗口
    check: '<path stroke-width="2.35" d="m4.5 12.25 5 5 10-10.5"/>',
    success: '<circle class="wash" cx="12" cy="12" r="9.25"/><path class="accent" d="m7.8 12.25 2.8 2.8 5.7-6"/>',
    warning: '<path class="wash" d="M10.1 4.6a2.2 2.2 0 0 1 3.8 0l8 13.1a2 2 0 0 1-1.75 3H3.85a2 2 0 0 1-1.75-3Z"/><path d="M12 9v4.2m0 3.65v.1" stroke-width="2.15"/>',
    alert: '<path d="M12 4.75v9m0 5v.15" stroke-width="2.9"/>',
    clock: '<circle class="wash" cx="12" cy="12" r="9.25"/><path class="accent" d="M12 6.8V12l3.7 2.2"/>',
    loading: '<circle opacity=".24" cx="12" cy="12" r="9.25"/><path d="M12 2.75A9.25 9.25 0 0 1 21.25 12"/>',
    moon: '<path class="wash" d="M20.95 14.4A9.3 9.3 0 0 1 9.6 3.05 9.25 9.25 0 1 0 20.95 14.4Z"/>',
    sun: '<circle class="wash" cx="12" cy="12" r="4.35"/><path class="accent" d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
    minimize: '<path d="M4.5 12h15"/>',
    maximize: '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>',
    close: '<path d="m5.5 5.5 13 13m0-13-13 13"/>',

    // 应用缺少图标时的类别标志，以及安装、卸载向导
    system: '<g fill="currentColor" stroke="none"><rect x="2.75" y="2.75" width="8.3" height="8.3" rx="1.55"/><rect x="12.95" y="2.75" width="8.3" height="8.3" rx="1.55" opacity=".7"/><rect x="2.75" y="12.95" width="8.3" height="8.3" rx="1.55" opacity=".7"/><rect x="12.95" y="12.95" width="8.3" height="8.3" rx="1.55"/></g>',
    app: '<rect class="wash" x="2.5" y="3.5" width="19" height="17" rx="3.2"/><path d="M2.5 9.5h19M6.5 6.55h.1m3.1 0h.1"/><path class="accent" d="M7 14.8h4"/>',
    unknown: '<rect class="wash" x="3" y="3" width="18" height="18" rx="4.2"/><path d="M8.85 10a3.17 3.17 0 1 1 4.9 2.65c-1.15.68-1.75.9-1.75 2m0 2.6v.1"/>',
    chat: '<path class="wash" d="M21.25 11.2c0 4.55-4.1 8.05-9.25 8.05-1.3 0-2.55-.2-3.7-.65L3.1 21l1.45-4.95a7.45 7.45 0 0 1-1.8-4.85c0-4.55 4.1-8.05 9.25-8.05s9.25 3.5 9.25 8.05Z"/><path d="M8 11.3h.1m3.85 0h.1m3.85 0h.1" stroke-width="2.3"/>',
    image: '<rect class="wash" x="3" y="3" width="18" height="18" rx="3.25"/><circle cx="8.5" cy="8.5" r="1.7"/><path d="m4 19 4.5-4.5 2.5 2.4 5.45-5.55L21 16"/>',
    gamepad: '<path class="wash" d="M8.9 5.5h6.2c3.4 0 4.8 2.5 5.6 6l1 4.7c.7 3.6-2.55 4.6-4.55 2.45L15 16.4H9l-2.15 2.25c-2 2.15-5.25 1.15-4.55-2.45l1-4.7c.8-3.5 2.2-6 5.6-6Z"/><path d="M5.9 11.2h4m-2-2v4m7-1.15h.1m2.25-2.3h.1"/>',
    book: '<path class="wash" d="M12 6.1A12 12 0 0 0 2.5 4.6v14A12 12 0 0 1 12 20a12 12 0 0 1 9.5-1.4v-14A12 12 0 0 0 12 6.1Z"/><path d="M12 6v14"/>',
    mail: '<rect class="wash" x="2.5" y="5" width="19" height="14" rx="3"/><path class="accent" d="m3.5 6.5 8.5 6 8.5-6"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.15" ry="9.5"/><path d="M2.5 12h19"/>',
    chip: '<rect class="wash" x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/><rect class="accent" x="9" y="9" width="6" height="6" rx="1.2"/>',
    drive: '<path d="m2.7 14 3.1-8a2 2 0 0 1 1.9-1.3h8.6A2 2 0 0 1 18.2 6l3.1 8"/><rect class="wash" x="2.5" y="12.5" width="19" height="7" rx="2.4"/><path class="accent" d="M6.3 16h.1m3.2 0h.1"/>',
  };

  // Qt 用 loadHtml 加载本地页面。直接克隆内联 SVG，避免 file: 下的跨文件 <use> 引用。
  const icons = new Map();
  for (const [name, shapes] of Object.entries(artwork)) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = shapes;
    icons.set(name, svg);
  }

  customElements.define('hk-icon', class extends HTMLElement {
    static get observedAttributes() { return ['name']; }

    connectedCallback() {
      this.setAttribute('aria-hidden', 'true');
      this.render();
    }

    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }

    render() {
      const icon = icons.get(this.getAttribute('name'));
      this.replaceChildren(...(icon ? [icon.cloneNode(true)] : []));
    }
  });
})();

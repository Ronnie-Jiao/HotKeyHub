function installerApp() {
  const defaultPath = '%LOCALAPPDATA%\\Programs\\HotKeyHub';
  const simulateFail = new URLSearchParams(location.search).get('simulate') === 'fail';

  return {
    version: '0.1.0',
    defaultPath,
    pathChoices: [defaultPath, 'C:\\Apps\\HotKeyHub', 'D:\\Apps\\HotKeyHub'],
    installPath: defaultPath,
    desktopShortcut: false,
    launchAfter: true,
    showDirectory: false,
    step: 1,
    modal: null,
    closed: false,
    installing: false,
    paused: false,
    progress: 0,
    currentTask: 0,
    installTimer: null,
    error: null,
    simulatedFailureUsed: false,

    get pathError() {
      const path = this.installPath.trim();
      if (path === defaultPath) return '';
      if (!path) return '请输入安装位置。';
      if (!/^[a-z]:\\/i.test(path)) return '请输入带盘符的完整路径，例如 D:\\Apps\\HotKeyHub。';
      if (/[<>:"/|?*\x00-\x1f]/.test(path.slice(2))) return '安装位置包含无效字符。';
      if (path.slice(3).split('\\').some(part => !part || /[ .]$/.test(part))) {
        return '安装位置含有空目录名，或目录名以空格或句点结尾。';
      }
      return '';
    },

    get tasks() {
      const shortcuts = this.desktopShortcut ? '创建快捷方式' : '创建开始菜单项';
      return ['解压文件', shortcuts, '写入卸载信息'];
    },

    get progressText() {
      if (this.paused) return '已暂停';
      if (this.progress === 100) return '正在完成安装…';
      return '正在' + this.tasks[this.currentTask] + '…';
    },

    focusPage() {
      this.$nextTick(() => {
        const headings = [...this.$el.querySelectorAll('.install-page h1')];
        headings.find(heading => heading.getClientRects().length)?.focus();
      });
    },

    goTo(step) {
      this.step = step;
      this.focusPage();
    },

    openModal(name) {
      this.modal = name;
      this.$nextTick(() => {
        this.$refs.dialog.showModal();
        this.$refs.dismissDialog.focus();
      });
    },

    closeModal() {
      this.$refs.dialog.close();
      this.modal = null;
      this.paused = false;
    },

    choosePath(path) {
      this.installPath = path;
      if (this.modal === 'path') this.closeModal();
    },

    stopInstall() {
      clearInterval(this.installTimer);
      this.installTimer = null;
      this.installing = false;
      this.paused = false;
    },

    startInstall() {
      if (this.installing || this.pathError) return;
      this.installPath = this.installPath.trim();
      this.installing = true;
      this.error = null;
      this.progress = 0;
      this.currentTask = 0;
      this.goTo(3);

      this.installTimer = setInterval(() => {
        if (this.paused) return;
        if (this.progress === 100) {
          this.stopInstall();
          this.goTo(4);
          return;
        }

        this.progress = Math.min(100, this.progress + 4);
        this.currentTask = this.progress < 70 ? 0 : this.progress < 88 ? 1 : 2;
        if (simulateFail && !this.simulatedFailureUsed && this.progress >= 30) {
          this.simulatedFailureUsed = true;
          this.stopInstall();
          this.error = {
            code: '0x80070020',
            task: this.tasks[0],
            message: '无法复制主程序文件。关闭占用目标文件的程序后再重试。'
          };
          this.focusPage();
        }
      }, 270);
    },

    backToSettings() {
      this.error = null;
      this.goTo(2);
    },

    requestClose() {
      if (this.closed) return;
      if (this.step === 4) {
        this.closePage();
      } else if (this.installing) {
        this.paused = true;
        this.openModal('cancel');
      } else {
        this.openModal('exit');
      }
    },

    confirmClose() {
      const canceledInstall = this.modal === 'cancel';
      this.stopInstall();
      this.closeModal();
      if (canceledInstall) {
        this.backToSettings();
      } else {
        this.closePage();
      }
    },

    closePage() {
      this.closed = true;
      this.focusPage();
    },

    finish() {
      if (this.launchAfter) {
        location.assign('../client/index.html');
      } else {
        this.closePage();
      }
    },

    restart() {
      this.closed = false;
      this.installPath = this.defaultPath;
      this.desktopShortcut = false;
      this.launchAfter = true;
      this.showDirectory = false;
      this.simulatedFailureUsed = false;
      this.error = null;
      this.goTo(1);
    }
  };
}

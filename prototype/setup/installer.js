function installerApp(){
  const params=new URLSearchParams(location.search);
  return {
    step:1,
    agreed:false,
    installPath:'C:\\Program Files\\HotKeyHub',
    startFolder:'HotKeyHub',
    modal:null,
    toast:'',
    checking:false,
    installing:false,
    paused:false,
    progress:0,
    currentTask:0,
    timer:null,
    finishTimer:null,
    installFailed:false,
    error:null,
    closed:false,
    closedReason:'exit',
    finishedAt:'',
    simulateFail:params.get('simulate')==='fail',
    simulatedFailureUsed:false,
    steps:[
      {n:1,name:'欢迎'},
      {n:2,name:'安装选项'},
      {n:3,name:'安装'},
      {n:4,name:'完成'}
    ],
    options:{desktop:true,startMenu:true,startup:false,autoScan:true,fileAssoc:false},
    pathChoices:[
      'C:\\Program Files\\HotKeyHub',
      'C:\\Program Files (x86)\\HotKeyHub',
      'D:\\Apps\\HotKeyHub'
    ],
    tasks:[
      {name:'创建安装目录',time:''},
      {name:'复制主程序文件',time:''},
      {name:'写入默认配置',time:''},
      {name:'创建开始菜单项',time:''},
      {name:'注册卸载信息',time:''},
      {name:'创建桌面快捷方式',time:''}
    ],
    get currentStep(){return this.installFailed?3:this.step},
    get pathError(){
      const p=(this.installPath||'').trim();
      if(!p)return '请输入安装路径';
      if(!/^[A-Za-z]:\\/.test(p))return '安装路径需使用完整盘符路径，例如 C:\\Program Files\\HotKeyHub';
      const rest=p.replace(/^[A-Za-z]:/,'');
      if(/[<>"|?*\u0000-\u001F]/.test(rest))return '安装路径包含无效字符';
      if(/[\\/]$/.test(p))return '安装路径不能以分隔符结尾';
      if(/(^|[\\/])\.\.?([\\/]|$)/.test(p))return '安装路径不能包含相对目录';
      if(/[ .]$/.test(p))return '安装路径不能以空格或句点结尾';
      return '';
    },
    get folderError(){
      if(!this.options.startMenu)return '';
      const folder=this.startFolder.trim();
      if(!folder)return '请输入开始菜单文件夹名称';
      if(/[\\/:*?"<>|]/.test(folder))return '开始菜单文件夹名称不能包含 \\ / : * ? " < > |';
      return '';
    },
    get progressText(){
      if(this.progress>=100)return '正在完成安装…';
      const task=this.tasks[this.currentTask];
      return task?'正在'+task.name+'…':'正在准备安装…';
    },
    notify(msg){
      this.toast=msg;
      clearTimeout(this._toastTimer);
      this._toastTimer=setTimeout(()=>this.toast='',2400);
    },
    now(){
      return new Date().toLocaleTimeString('zh-CN',{hour12:false});
    },
    next(){
      if(this.checking||this.installing)return;
      if(this.step===1){
        if(!this.agreed){this.notify('请先勾选同意用户协议与隐私政策');return}
        if(this.pathError){this.notify(this.pathError);return}
        this.checking=true;
        setTimeout(()=>{
          this.checking=false;
          this.step=2;
        },450);
        return;
      }
      if(this.step===2)this.startInstall();
    },
    back(){
      if(this.installing||this.checking)return;
      if(this.step===2)this.step=1;
    },
    choosePath(path){
      this.installPath=path;
      this.modal=null;
      this.notify('安装路径已更新');
    },
    startInstall(){
      if(this.installing)return;
      if(this.pathError){this.notify(this.pathError);return}
      if(this.folderError){this.notify(this.folderError);return}
      this.runInstall();
    },
    runInstall(){
      this.clearTimers();
      this.step=3;
      this.installing=true;
      this.paused=false;
      this.installFailed=false;
      this.error=null;
      this.progress=0;
      this.currentTask=0;
      this.finishedAt='';
      this.modal=null;
      this.tasks.forEach(task=>task.time='');
      this.timer=setInterval(()=>{
        if(this.paused)return;
        this.progress=Math.min(100,this.progress+2+Math.round(Math.random()*4));
        const idx=Math.min(this.tasks.length-1,Math.floor(this.progress/(100/this.tasks.length)));
        if(idx>this.currentTask){
          for(let i=this.currentTask;i<idx;i++){
            if(!this.tasks[i].time)this.tasks[i].time=this.now();
          }
          this.currentTask=idx;
        }
        if(this.simulateFail&&!this.simulatedFailureUsed&&this.progress>=30){
          this.progress=30;
          this.currentTask=1;
          this.simulatedFailureUsed=true;
          this.clearTimers();
          this.installing=false;
          this.installFailed=true;
          this.error={
            code:'0x80070020',
            message:'无法复制主程序文件，目标文件可能被其他程序占用。',
            task:'复制主程序文件'
          };
          return;
        }
        if(this.progress>=100){
          this.progress=100;
          this.tasks.forEach(task=>{if(!task.time)task.time=this.now()});
          this.currentTask=this.tasks.length-1;
          this.clearTimers();
          this.installing=false;
          this.finishedAt=this.now();
          this.finishTimer=setTimeout(()=>{this.step=4;},650);
        }
      },320);
    },
    retryInstall(){
      if(this.installing)return;
      this.runInstall();
    },
    requestCancel(){
      if(!this.installing)return;
      this.paused=true;
      this.modal='cancel';
    },
    resumeInstall(){
      this.paused=false;
      this.modal=null;
    },
    confirmCancel(){
      this.clearTimers();
      this.installing=false;
      this.paused=false;
      this.modal=null;
      this.progress=0;
      this.currentTask=0;
      this.installFailed=false;
      this.error=null;
      this.tasks.forEach(task=>task.time='');
      this.step=2;
      this.notify('已取消安装，未写入任何文件');
    },
    backToOptions(){
      this.clearTimers();
      this.installing=false;
      this.paused=false;
      this.installFailed=false;
      this.error=null;
      this.progress=0;
      this.currentTask=0;
      this.tasks.forEach(task=>task.time='');
      this.step=2;
    },
    requestClose(){
      if(this.installing){this.requestCancel();return}
      this.modal='close';
    },
    exitWizard(){
      this.clearTimers();
      this.modal=null;
      this.installing=false;
      this.paused=false;
      this.installFailed=false;
      this.closed=true;
      this.closedReason='exit';
    },
    finishClosed(){
      this.closed=true;
      this.closedReason='done';
    },
    reopen(){
      this.closed=false;
      if(this.closedReason==='exit')this.reset();
    },
    launch(){
      if(this._launched)return;
      this._launched=true;
      this.notify('正在启动 热键管家…');
      setTimeout(()=>{location.href='../client/index.html'},400);
    },
    closeModal(){
      if(this.modal==='cancel'){this.resumeInstall();return}
      this.modal=null;
    },
    reset(){
      this.clearTimers();
      this.step=1;
      this.agreed=false;
      this.modal=null;
      this.checking=false;
      this.installing=false;
      this.paused=false;
      this.progress=0;
      this.currentTask=0;
      this.installFailed=false;
      this.error=null;
      this.closed=false;
      this.closedReason='exit';
      this.finishedAt='';
      this.tasks.forEach(task=>task.time='');
      this._launched=false;
      this.simulatedFailureUsed=false;
    },
    clearTimers(){
      clearInterval(this.timer);
      clearTimeout(this.finishTimer);
      this.timer=null;
      this.finishTimer=null;
    }
  }
}

function uninstallerApp(){
  const params=new URLSearchParams(location.search);
  return {
    step:1,
    loading:true,
    loadError:'',
    info:null,
    partial:false,
    removeUserData:false,
    removeLogs:true,
    confirmed:false,
    modal:null,
    toast:'',
    installing:false,
    paused:false,
    progress:0,
    currentTask:0,
    timer:null,
    finishTimer:null,
    failed:false,
    error:null,
    closed:false,
    closedReason:'exit',
    completedAt:'',
    tasks:[],
    simulatedFailureUsed:false,
    steps:[
      {n:1,name:'确认范围'},
      {n:2,name:'卸载'},
      {n:3,name:'完成'}
    ],
    get currentStep(){return this.failed?2:this.step},
    get requiredItems(){
      return [
        {name:'程序文件与组件',detail:this.info?'约 '+this.info.sizeMb+' MB':''},
        {name:'桌面与开始菜单快捷方式',detail:''},
        {name:'开机启动项',detail:''},
        {name:'卸载信息与注册表项',detail:''},
        {name:'系统热键驱动 HotKeyHubDrv',detail:this.info&&this.info.driver?'已安装':'未安装'}
      ];
    },
    get deleteText(){
      const items=['程序文件','快捷方式','开机启动项','卸载信息'];
      if(this.info&&this.info.driver)items.push('热键驱动');
      if(this.removeLogs)items.push('日志与缓存');
      if(this.removeUserData)items.push('用户配置');
      return items.join('、');
    },
    get keepText(){
      const items=[];
      if(!this.removeUserData)items.push('用户配置与热键记录');
      if(!this.removeLogs)items.push('日志与缓存');
      return items.length?items.join('、'):'无';
    },
    get freedMb(){
      let mb=this.info?this.info.sizeMb:180;
      if(this.removeLogs)mb+=13.8;
      if(this.removeUserData)mb+=12.4;
      return mb.toFixed(1);
    },
    get retainedMb(){
      let mb=0;
      if(!this.removeUserData)mb+=12.4;
      if(!this.removeLogs)mb+=13.8;
      return mb.toFixed(1);
    },
    get progressText(){
      if(this.progress>=100)return '正在完成卸载…';
      const task=this.tasks[this.currentTask];
      return task?'正在'+task.name+'…':'正在准备卸载…';
    },
    init(){
      this.loadInfo();
    },
    loadInfo(){
      this.loading=true;
      this.loadError='';
      this.info=null;
      clearTimeout(this._loadTimer);
      this._loadTimer=setTimeout(()=>{
        if(params.get('simulate')==='read-fail'){
          this.loading=false;
          this.loadError='未找到 HotKeyHub 的安装信息，可能已被卸载。';
          return;
        }
        this.info={
          version:'0.1.0',
          path:'C:\\Program Files\\HotKeyHub',
          installedAt:'2026-10-26 14:32',
          sizeMb:180,
          driver:true,
          configPath:'%APPDATA%\\HotKeyHub',
          logsPath:'%LOCALAPPDATA%\\HotKeyHub'
        };
        this.loading=false;
      },500);
    },
    notify(msg){
      this.toast=msg;
      clearTimeout(this._toastTimer);
      this._toastTimer=setTimeout(()=>this.toast='',2400);
    },
    now(){
      return new Date().toLocaleTimeString('zh-CN',{hour12:false});
    },
    buildTasks(){
      const names=['停止并移除热键驱动','删除程序文件与组件','清理快捷方式与启动项','清理卸载信息与注册表项'];
      if(this.removeLogs)names.push('删除日志与缓存');
      if(this.removeUserData)names.push('删除用户配置与热键记录');
      return names.map(name=>({name,time:''}));
    },
    openConfirm(){
      if(this.loading||this.loadError||this.installing)return;
      this.confirmed=false;
      this.modal='confirm';
    },
    confirmUninstall(){
      if(!this.confirmed||this.installing)return;
      this.modal=null;
      this.runUninstall();
    },
    runUninstall(){
      this.clearTimers();
      this.step=2;
      this.installing=true;
      this.paused=false;
      this.failed=false;
      this.error=null;
      this.progress=0;
      this.currentTask=0;
      this.completedAt='';
      this.modal=null;
      this.tasks=this.buildTasks();
      this.timer=setInterval(()=>{
        if(this.paused)return;
        this.progress=Math.min(100,this.progress+2+Math.round(Math.random()*4));
        const total=this.tasks.length;
        const idx=Math.min(total-1,Math.floor(this.progress/(100/total)));
        if(idx>this.currentTask){
          for(let i=this.currentTask;i<idx;i++){
            if(!this.tasks[i].time)this.tasks[i].time=this.now();
          }
          this.currentTask=idx;
        }
        if(params.get('simulate')==='fail'&&!this.simulatedFailureUsed&&this.progress>=30){
          this.progress=30;
          this.currentTask=1;
          this.simulatedFailureUsed=true;
          this.clearTimers();
          this.installing=false;
          this.failed=true;
          this.error={
            code:'0x80070005',
            message:'无法删除程序文件，请退出正在运行的热键管家或以管理员身份重试。',
            task:'删除程序文件与组件'
          };
          return;
        }
        if(this.progress>=100){
          this.progress=100;
          this.tasks.forEach(task=>{if(!task.time)task.time=this.now()});
          this.currentTask=this.tasks.length-1;
          this.clearTimers();
          this.installing=false;
          this.completedAt=this.now();
          this.finishTimer=setTimeout(()=>{this.step=3;},650);
        }
      },320);
    },
    retryUninstall(){
      if(this.installing)return;
      this.runUninstall();
    },
    requestCancel(){
      if(!this.installing)return;
      this.paused=true;
      this.modal='cancel';
    },
    resumeUninstall(){
      this.paused=false;
      this.modal=null;
    },
    abortUninstall(){
      this.clearTimers();
      this.installing=false;
      this.paused=false;
      this.modal=null;
      this.progress=0;
      this.currentTask=0;
      this.failed=false;
      this.error=null;
      this.tasks=[];
      this.step=1;
      this.partial=true;
      this.notify('已中断卸载，部分文件可能已被删除');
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
      if(this.step===2){
        this.step=1;
        this.progress=0;
        this.currentTask=0;
        this.failed=false;
        this.error=null;
        this.tasks=[];
        this.partial=true;
      }
      this.closed=true;
      this.closedReason='exit';
    },
    finishClosed(){
      this.closed=true;
      this.closedReason='done';
    },
    reopen(){
      this.closed=false;
    },
    closeModal(){
      if(this.modal==='cancel'){this.resumeUninstall();return}
      this.modal=null;
    },
    clearTimers(){
      clearInterval(this.timer);
      clearTimeout(this.finishTimer);
      this.timer=null;
      this.finishTimer=null;
    }
  }
}

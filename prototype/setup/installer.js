function installerApp(){
  return {
    step:1,
    agreed:true,
    installPath:'C:\\Program Files\\HotKeyHub',
    startFolder:'HotKeyHub',
    modal:null,
    toast:'',
    progress:0,
    timer:null,
    currentTask:0,
    cancelled:false,
    options:{
      desktop:true,
      startMenu:true,
      startup:false,
      autoScan:true,
      fileAssoc:true
    },
    finish:{
      launch:true,
      openHotkeys:true,
      changelog:true
    },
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
    notify(msg){
      this.toast=msg;
      clearTimeout(this._toastTimer);
      this._toastTimer=setTimeout(()=>this.toast='',2200);
    },
    next(){
      if(this.step===1 && !this.agreed) return;
      if(this.step===1){this.step=2; return}
      if(this.step===2){this.startInstall(); return}
    },
    back(){
      if(this.step===2)this.step=1;
    },
    choosePath(path){
      this.installPath=path;
      this.modal=null;
      this.notify('安装路径已更新');
    },
    startInstall(){
      this.step=3;
      this.progress=0;
      this.currentTask=0;
      this.cancelled=false;
      this.tasks.forEach(t=>t.time='');
      clearInterval(this.timer);
      const started=Date.now();
      this.timer=setInterval(()=>{
        if(this.cancelled)return;
        this.progress=Math.min(100,this.progress+Math.max(2,Math.round(Math.random()*6)));
        const idx=Math.min(this.tasks.length-1,Math.floor(this.progress/(100/this.tasks.length)));
        if(idx>this.currentTask){
          for(let i=this.currentTask;i<idx;i++){
            if(!this.tasks[i].time)this.tasks[i].time=new Date().toLocaleTimeString('zh-CN',{hour12:false});
          }
          this.currentTask=idx;
        }
        if(this.progress>=100){
          this.tasks.forEach(t=>{if(!t.time)t.time=new Date().toLocaleTimeString('zh-CN',{hour12:false})});
          clearInterval(this.timer);
          setTimeout(()=>this.step=4,650);
        }
      },380);
    },
    requestCancel(){
      this.cancelled=true;
      this.modal='cancel';
    },
    resumeInstall(){
      this.cancelled=false;
      this.modal=null;
    },
    confirmCancel(){
      clearInterval(this.timer);
      this.modal=null;
      this.progress=0;
      this.step=2;
      this.cancelled=false;
      this.notify('已取消安装');
    },
    launch(){
      this.notify('正在启动 HotKeyHub…');
      setTimeout(()=>location.href='/',650);
    },
    reset(){
      clearInterval(this.timer);
      this.progress=0;
      this.currentTask=0;
      this.step=1;
      this.modal=null;
    }
  }
}
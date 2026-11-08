function isNativeHotkeyClient(){
  return Boolean(window.qt && window.qt.webChannelTransport && window.QWebChannel);
}

// Release manifest published next to the installer. The native client fetches
// it through the update checker; the browser prototype reads it directly.
const UPDATE_MANIFEST_URL='http://106.55.34.191/hotkeyhub/latest.json';
const PROTOTYPE_VERSION='0.1.0';

function compareVersions(left,right){
  const segments=value=>String(value??'').split('-')[0].split('.')
    .map(part=>Number.parseInt(part,10))
    .filter(part=>Number.isFinite(part));
  const a=segments(left);
  const b=segments(right);
  const count=Math.max(a.length,b.length);
  for(let index=0;index<count;index++){
    const av=a[index]||0;
    const bv=b[index]||0;
    if(av!==bv)return av<bv?-1:1;
  }
  return 0;
}

function parseNativeShortcut(value){
  const parts=value.split('+').map(x=>x.trim()).filter(Boolean);
  if(!parts.length)return null;
  let modifiers=0;
  let virtualKey=0;
  const modifierMap={ctrl:2,control:2,alt:1,shift:4,win:8,windows:8,meta:8};
  const keyMap={space:32,tab:9,enter:13,return:13,esc:27,escape:27,left:37,up:38,right:39,down:40,delete:46,backspace:8};
  parts.forEach((part,index)=>{
    const key=part.toLowerCase();
    if(modifierMap[key]!==undefined){modifiers|=modifierMap[key];return}
    if(index!==parts.length-1)return;
    if(/^[a-z]$/.test(key))virtualKey=key.charCodeAt(0)-96+64;
    else if(/^[0-9]$/.test(key))virtualKey=key.charCodeAt(0);
    else if(/^f([1-9]|1[0-9]|2[0-4])$/.test(key))virtualKey=111+Number(key.slice(1));
    else if(keyMap[key]!==undefined)virtualKey=keyMap[key];
  });
  return virtualKey?{modifiers,virtualKey}:null;
}

function normalizeSearchText(value){
  return String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
}

function normalizeHotkey(value){
  return String(value??'').split('+').map(x=>normalizeSearchText(x)).filter(Boolean).join('+');
}

function hotkeySearchValue(item){
  return normalizeHotkey(Array.isArray(item.keys)?item.keys.join('+'):item.hotkey);
}

function hotkeyPartCount(item){
  return hotkeySearchValue(item).split('+').filter(Boolean).length;
}

function searchFieldRank(value, query){
  const normalized=normalizeSearchText(value);
  if(!normalized)return Number.POSITIVE_INFINITY;
  if(normalized===query)return 0;
  if(normalized.startsWith(query))return 1;
  if(normalized.includes(query))return 2;
  return Number.POSITIVE_INFINITY;
}

function hotkeySearchRank(item, hotkeyQuery){
  const hotkey=hotkeySearchValue(item);
  if(hotkey===hotkeyQuery)return 0;
  if(hotkey.startsWith(hotkeyQuery))return 1;
  if(hotkey.includes(hotkeyQuery))return 2;
  return Number.POSITIVE_INFINITY;
}

function hotkeyHub(){
  return {
    page:'list', settingsTab:'general', selectedId:1, search:'', modifyOpen:false, releaseOpen:false,
    toast:'', conflictInput:'Ctrl + Shift + Space', conflictResult:null, historyFilter:'all',
    nativeMode:false, nativeBridge:null, nativeError:'',
    update:{phase:'idle',current:'',latest:'',notes:[],url:'',error:''}, updateOpen:false, updateChecker:null, dismissedUpdateVersions:[],
    settings:{startup:false,autoScan:true,showSystem:true,showAdvanced:true,confirmDelete:true,protectSystem:true},
    hotkeys:[
      {id:1,keys:['Alt'],app:'腾讯电脑管家',exe:'MiniHomePagePro.exe',icon:'盾',iconClass:'blue',pid:'65208 / 63612',path:'C:\\Users\\22567\\QOPCMgr\\18.2.30648.204\\MiniHomePagePro.exe',window:'腾讯电脑管家 - 实时防护中',company:'腾讯科技（深圳）有限公司',desc:'腾讯电脑管家',version:'18.2.30648.204',type:'全局热键（系统级）',hotkeyId:'0x000003F2 (1010)',hwnd:'0x0018053A (1575226)',thread:'63612',object:'RegisterHotKey (User32.dll)',created:'2025-05-24 14:32:18'},
      {id:2,keys:['Alt','A'],app:'微信',exe:'Weixin.exe',icon:'微',iconClass:'green',pid:'19748 / 19796',path:'C:\\Program Files\\Tencent\\WeChat\\Weixin.exe',window:'微信',company:'腾讯科技（深圳）有限公司',desc:'微信',version:'4.0.5',type:'全局热键',hotkeyId:'0x00007141',hwnd:'0x009E0F44',thread:'19796',object:'RegisterHotKey (User32.dll)',created:'2025-06-02 09:25:40'},
      {id:3,keys:['Ctrl','Alt','A'],app:'TIM',exe:'TIM.exe',icon:'T',iconClass:'teal',pid:'41292 / 41656',path:'C:\\Program Files (x86)\\Tencent\\TIM\\Bin\\TIM.exe',window:'TIM',company:'腾讯',desc:'TIM',version:'3.5.0',type:'全局热键',hotkeyId:'0x0000C09F',hwnd:'0x00000000',thread:'41656',object:'RegisterHotKey (User32.dll)',created:'2025-06-10 11:08:11'},
      {id:4,keys:['Alt','1'],app:'Adobe Photoshop',exe:'Photoshop.exe',icon:'Ps',iconClass:'navy',pid:'28708 / 81256',path:'C:\\Program Files\\Adobe\\Adobe Photoshop 2025\\Photoshop.exe',window:'Adobe Photoshop 2025',company:'Adobe',desc:'Adobe Photoshop',version:'26.4',type:'全局热键',hotkeyId:'0x616C7431',hwnd:'0x00000000',thread:'81256',object:'RegisterHotKey (User32.dll)',created:'2025-06-14 12:22:01'},
      {id:5,keys:['Win','Alt','G'],app:'Xbox Game Bar',exe:'GameBar.exe',icon:'X',iconClass:'green',pid:'33604 / 11220',path:'C:\\Windows\\System32\\GameBar.exe',window:'Xbox Game Bar',company:'Microsoft Corporation',desc:'Xbox Game Bar',version:'7.224',type:'系统热键',hotkeyId:'0x0000B102',hwnd:'0x00000000',thread:'11220',object:'RegisterHotKey (User32.dll)',created:'2025-06-15 15:04:27'},
      {id:6,keys:['Ctrl','Alt','F'],app:'网易有道翻译',exe:'YoudaoDict.exe',icon:'有',iconClass:'red',pid:'25912 / 15604',path:'C:\\Users\\22567\\AppData\\Local\\youdao\\dict\\Application\\YoudaoDict.exe',window:'网易有道翻译',company:'网易',desc:'有道词典',version:'11.0',type:'全局热键',hotkeyId:'0x00000129',hwnd:'0x00000000',thread:'15604',object:'RegisterHotKey (User32.dll)',created:'2025-06-16 08:42:19'}
    ],
    history:[
      {time:'2025-06-18 14:32:21',type:'release',typeName:'释放热键',keys:['Alt'],app:'腾讯电脑管家',exe:'MiniHomePagePro.exe',icon:'盾',iconClass:'blue',result:'成功'},
      {time:'2025-06-18 13:15:03',type:'modify',typeName:'修改热键',keys:['Ctrl','Alt','A'],app:'TIM',exe:'TIM.exe',icon:'T',iconClass:'teal',result:'成功'},
      {time:'2025-06-18 11:47:56',type:'modify',typeName:'修改热键',keys:['Alt','W'],app:'微信',exe:'Weixin.exe',icon:'微',iconClass:'green',result:'失败'},
      {time:'2025-06-18 11:20:12',type:'conflict',typeName:'冲突检测',keys:['Ctrl','Alt','S'],app:'Google Chrome',exe:'chrome.exe',icon:'Ch',iconClass:'purple',result:'无冲突'},
      {time:'2025-06-18 10:05:17',type:'release',typeName:'释放热键',keys:['Win','G'],app:'Xbox Game Bar',exe:'GameBar.exe',icon:'X',iconClass:'green',result:'成功'},
      {time:'2025-06-17 18:33:09',type:'modify',typeName:'修改热键',keys:['Ctrl','Alt','F'],app:'网易有道翻译',exe:'YoudaoDict.exe',icon:'有',iconClass:'red',result:'成功'},
      {time:'2025-06-17 16:21:44',type:'conflict',typeName:'冲突检测',keys:['Alt','1'],app:'Adobe Photoshop',exe:'Photoshop.exe',icon:'Ps',iconClass:'navy',result:'发现冲突'},
      {time:'2025-06-17 14:12:36',type:'release',typeName:'释放热键',keys:['Alt','Space'],app:'Windows 系统',exe:'explorer.exe',icon:'⊞',iconClass:'blue',result:'成功'}
    ],
    get selected(){return this.hotkeys.find(x=>x.id===this.selectedId)||this.hotkeys[0]||null},
    get filteredHotkeys(){
      const q=normalizeSearchText(this.search);
      if(!q)return this.hotkeys;
      const hotkeyQuery=normalizeHotkey(q);
      return this.hotkeys
        .map((item,index)=>({
          item,
          index,
          hotkeyRank:hotkeySearchRank(item,hotkeyQuery),
          appRank:searchFieldRank(item.app,q),
          exeRank:searchFieldRank(item.exe,q),
          pathRank:searchFieldRank(item.path,q)
        }))
        .filter(result=>Number.isFinite(Math.min(result.hotkeyRank,result.appRank,result.exeRank,result.pathRank)))
        .sort((a,b)=>{
          // An exact shortcut match is the strongest signal: searching "alt"
          // must put the standalone Alt registration before Alt combinations.
          if(a.hotkeyRank!==b.hotkeyRank)return a.hotkeyRank-b.hotkeyRank;
          if(a.hotkeyRank<Number.POSITIVE_INFINITY){
            const partCountDelta=hotkeyPartCount(a.item)-hotkeyPartCount(b.item);
            if(partCountDelta!==0)return partCountDelta;
          }
          const aTextRank=Math.min(a.appRank,a.exeRank,a.pathRank);
          const bTextRank=Math.min(b.appRank,b.exeRank,b.pathRank);
          if(aTextRank!==bTextRank)return aTextRank-bTextRank;
          return a.index-b.index;
        })
        .map(result=>result.item);
    },
    get filteredHistory(){return this.historyFilter==='all'?this.history:this.history.filter(h=>h.type===this.historyFilter)},
    init(){
      if(!isNativeHotkeyClient())return;
      this.nativeMode=true;
      this.hotkeys=[];
      this.history=[];
      this.selectedId=null;
      new QWebChannel(window.qt.webChannelTransport, channel=>{
        this.nativeBridge=channel.objects.hotkeyBridge;
        this.updateChecker=channel.objects.updateChecker;
        this.bindUpdateCheck();
        this.refresh();
      });
    },
    nav(p){this.page=p; this.modifyOpen=false; this.releaseOpen=false; window.scrollTo(0,0)},
    notify(msg){this.toast=msg; clearTimeout(this._tt); this._tt=setTimeout(()=>this.toast='',2200)},
    bindUpdateCheck(){
      if(!this.updateChecker)return;
      this.syncDismissedVersions();
      if(this.updateChecker.dismissedVersionsChanged){
        this.updateChecker.dismissedVersionsChanged.connect(()=>this.syncDismissedVersions());
      }
      this.updateChecker.stateChanged.connect(state=>this.applyUpdateState(state));
      this.checkUpdate(true);
    },
    syncDismissedVersions(){
      const versions=this.updateChecker?.dismissedVersions;
      this.dismissedUpdateVersions=Array.isArray(versions)?versions.slice():[];
    },
    isUpdateVersionDismissed(version){
      if(!version)return false;
      if(this.nativeMode&&this.dismissedUpdateVersions.includes(version))return true;
      try{
        const versions=JSON.parse(window.localStorage.getItem('hotkeyhub.dismissedUpdateVersions')||'[]');
        return Array.isArray(versions)&&versions.includes(version);
      }catch(error){return false}
    },
    dismissUpdate(){
      const version=String(this.update.latest||'').trim();
      if(version){
        if(this.nativeMode&&this.updateChecker&&this.updateChecker.dismissUpdateVersion){
          if(!this.dismissedUpdateVersions.includes(version))this.dismissedUpdateVersions=[...this.dismissedUpdateVersions,version];
          this.updateChecker.dismissUpdateVersion(version);
        }
        try{
          const saved=JSON.parse(window.localStorage.getItem('hotkeyhub.dismissedUpdateVersions')||'[]');
          const versions=Array.isArray(saved)?saved:[];
          if(!versions.includes(version))versions.push(version);
          window.localStorage.setItem('hotkeyhub.dismissedUpdateVersions',JSON.stringify(versions));
        }catch(error){}
      }
      this.updateOpen=false;
    },
    applyUpdateState(state){
      if(!state)return;
      const phase=state.phase||'idle';
      this.update={
        phase,
        current:state.currentVersion||this.update.current,
        latest:state.latestVersion||this.update.latest,
        notes:Array.isArray(state.notes)?state.notes:[],
        url:state.downloadUrl||'',
        error:state.error||''
      };
      if(phase==='available'){
        if(this.silentUpdateCheck&&this.isUpdateVersionDismissed(this.update.latest)){
          this.updateOpen=false;
          return;
        }
        this.updateOpen=true;
        return;
      }
      if(this.silentUpdateCheck)return;
      if(phase==='latest')this.notify('当前已是最新版本 '+this.update.current);
      if(phase==='error')this.notify(this.update.error||'检查更新失败');
    },
    checkUpdate(silent){
      this.silentUpdateCheck=Boolean(silent);
      if(this.nativeMode){
        if(!this.updateChecker){this.notify('本地服务尚未连接');return}
        this.updateChecker.check();
        return;
      }
      this.update={...this.update,phase:'checking'};
      fetch(UPDATE_MANIFEST_URL,{cache:'no-store'})
        .then(response=>{if(!response.ok)throw new Error(String(response.status));return response.json()})
        .then(manifest=>{
          const installer=manifest.installer||{};
          this.applyUpdateState({
            phase:compareVersions(manifest.version,PROTOTYPE_VERSION)>0?'available':'latest',
            currentVersion:PROTOTYPE_VERSION,
            latestVersion:manifest.version,
            notes:manifest.notes||[],
            downloadUrl:installer.url||manifest.downloadUrl||''
          });
        })
        .catch(()=>this.applyUpdateState({phase:'error',currentVersion:PROTOTYPE_VERSION,error:'无法连接更新服务器'}));
    },
    downloadUpdate(){
      const url=this.update.url;
      if(!url){this.notify('暂无可用的安装包');return}
      this.updateOpen=false;
      this.openExternal(url);
    },
    openExternal(url){
      if(!url)return;
      if(this.nativeMode&&this.updateChecker){this.updateChecker.openLink(url);return}
      window.open(url,'_blank','noopener');
    },
    refresh(){
      if(this.nativeMode){
        if(!this.nativeBridge){this.nativeError='正在连接本地服务…';return}
        this.nativeBridge.scan(result=>{
          this.hotkeys=result.ok?(result.items||[]):[];
          this.selectedId=this.hotkeys[0]?.id||null;
          this.nativeError=result.ok?'':(result.error||'本地热键服务暂不可用。');
          this.notify(result.ok?'已扫描系统热键，共发现 '+(result.count||0)+' 个占用项':this.nativeError);
        });
        return;
      }
      this.notify('已重新扫描系统热键，共发现 '+this.hotkeys.length+' 个占用项')
    },
    selectRow(id){this.selectedId=id},
    openModify(id){if(id)this.selectedId=id; if(this.selected?.canRelease===false){this.notify('当前仅确认了占用状态，安装驱动后才能修改或释放');return} if(this.selected)this.modifyOpen=true},
    openRelease(id){if(id)this.selectedId=id; if(this.selected?.canRelease===false){this.notify('当前仅确认了占用状态，安装驱动后才能修改或释放');return} if(this.selected)this.releaseOpen=true},
    openDetail(id){if(id)this.selectedId=id; this.page='detail'},
    releaseSelected(){
      const s=this.selected;if(!s)return;
      if(s.canRelease===false){this.notify('当前仅确认了占用状态，安装驱动后才能识别并释放该热键');return}
      if(this.nativeMode){
        if(!this.nativeBridge){this.notify('本地热键服务尚未连接');return}
        this.nativeBridge.release(s.pidValue||0,s.tidValue||0,s.hotkeyIdValue||0,s.backend||'hotkeyhub',result=>{
          if(!result.ok){this.notify(result.error||'释放热键失败');return}
          this.hotkeys=this.hotkeys.filter(h=>h.id!==s.id);
          this.selectedId=this.hotkeys[0]?.id||null;
          this.releaseOpen=false;
          this.notify('已释放 '+s.keys.join(' + '));
        });
        return;
      }
      this.history.unshift({time:new Date().toLocaleString('zh-CN',{hour12:false}),type:'release',typeName:'释放热键',keys:[...s.keys],app:s.app,exe:s.exe,icon:s.icon,iconClass:s.iconClass,result:'成功'});
      this.hotkeys=this.hotkeys.filter(h=>h.id!==s.id); this.selectedId=this.hotkeys[0]?.id||null; this.releaseOpen=false; this.notify('已释放 '+s.keys.join(' + '));
    },
    saveModify(newValue,mode){
      const s=this.selected;if(!s)return;
      if(this.nativeMode){
        this.modifyOpen=false;
        this.notify('通用修改需要对应的应用适配器，当前版本暂未启用');
        return;
      }
      const keys=newValue.split('+').map(x=>x.trim()).filter(Boolean);
      if(keys.length){s.keys=keys}
      this.history.unshift({time:new Date().toLocaleString('zh-CN',{hour12:false}),type:'modify',typeName:'修改热键',keys:[...s.keys],app:s.app,exe:s.exe,icon:s.icon,iconClass:s.iconClass,result:'成功'});
      this.modifyOpen=false;this.notify('已保存修改（交互原型模拟）');
    },
    detectConflict(){
      const raw=this.conflictInput.replace(/\s+/g,' ').trim();
      if(this.nativeMode){
        const shortcut=parseNativeShortcut(raw);
        if(!shortcut){this.conflictResult={available:false,hotkey:raw,error:'请输入有效的快捷键组合'};return}
        if(!this.nativeBridge){this.notify('本地热键服务尚未连接');return}
        this.nativeBridge.checkConflict(shortcut.modifiers,shortcut.virtualKey,result=>{
          const normalized=raw.split('+').map(x=>x.trim().toLowerCase()).join('+');
          const found=this.hotkeys.find(h=>h.keys.map(x=>x.toLowerCase()).join('+')===normalized);
          this.conflictResult=result.ok
            ? (result.available?{available:true,hotkey:raw}:{available:false,hotkey:raw,item:found,error:result.error})
            : {available:false,hotkey:raw,error:result.error||'冲突检测失败'};
          if(!result.ok)this.notify(this.conflictResult.error);
        });
        return;
      }
      const normalized=raw.split('+').map(x=>x.trim().toLowerCase()).join('+');
      const found=this.hotkeys.find(h=>h.keys.map(x=>x.toLowerCase()).join('+')===normalized);
      this.conflictResult=found?{available:false,hotkey:raw,item:found}:{available:true,hotkey:raw};
      this.history.unshift({time:new Date().toLocaleString('zh-CN',{hour12:false}),type:'conflict',typeName:'冲突检测',keys:raw.split('+').map(x=>x.trim()),app:found?found.app:'—',exe:found?found.exe:'—',icon:found?found.icon:'✓',iconClass:found?found.iconClass:'teal',result:found?'发现冲突':'无冲突'});
    },
    copyPath(){if(this.selected){navigator.clipboard?.writeText(this.selected.path);this.notify(this.selected.canRelease===false?'当前没有可用的程序路径':'已复制程序路径')}},
    openLocation(){
      if(!this.selected)return;
      if(this.selected.canRelease===false){this.notify('当前无法识别占用程序位置，请先安装驱动');return}
      if(this.nativeMode){
        if(!this.nativeBridge){this.notify('本地热键服务尚未连接');return}
        this.nativeBridge.openLocation(this.selected.path,result=>{
          if(!result.ok)this.notify(result.error||'无法打开程序位置');
        });
        return;
      }
      this.notify('原型演示：将打开 '+(this.selected?.exe||'程序')+' 所在目录')
    },
    resultClass(r){return r==='失败'?'danger-text':r==='发现冲突'?'warn-text':'success-text'}
  }
}

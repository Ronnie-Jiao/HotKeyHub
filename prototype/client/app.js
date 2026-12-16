function isNativeHotkeyClient(){
  return Boolean(window.qt && window.qt.webChannelTransport && window.QWebChannel);
}

// Release manifest published next to the installer. The native client fetches
// it through the update checker; the browser prototype reads it directly.
// Sources are tried in order: the public domain first, then the server IP.
const UPDATE_MANIFEST_URLS=['https://hotkeyhub.lumaforge.cn/hotkeyhub/latest.json','http://106.55.34.191/hotkeyhub/latest.json'];
const PROTOTYPE_VERSION='0.1.1';
const GITHUB_REPO_URL='https://github.com/Ronnie-Jiao/HotKeyHub';
const GITHUB_ISSUES_URL=GITHUB_REPO_URL+'/issues/new';
const GITHUB_RELEASES_URL=GITHUB_REPO_URL+'/releases';
const PRODUCT_SITE_URL='https://lumaforge.cn/products/hotkeyhub';
const COMPANY_SITE_URL='https://lumaforge.cn';
const CONFLICT_CHECK_TIMEOUT_MS=10000;
const HISTORY_STORAGE_KEY='hotkeyhub.operationHistory.v1';
const HISTORY_LIMIT=300;
const DAY_MS=86400000;
const SETTINGS_STORAGE_KEY='hotkeyhub.settings';
const LANGUAGE_STORAGE_KEY='hotkeyhub.language';
const DEFAULT_LANGUAGE='zh';
const DEFAULT_SETTINGS=Object.freeze({
  startup:false,autoScan:true,showSystem:true,showAdvanced:true,confirmDelete:true,protectSystem:true
});
const SETTING_LABELS={
  startup:'开机自动启动',autoScan:'启动时自动扫描',showSystem:'显示系统热键',
  showAdvanced:'显示高级信息',confirmDelete:'删除前二次确认',protectSystem:'保护系统关键热键'
};
// English display strings keyed by the Chinese source text. Chinese mode returns the key as-is.
const I18N_EN={
  '热键管家':'HotKeyHub','HotKeyHub':'Hotkey Manager','热键管家 · HotKeyHub':'HotKeyHub',
  '最小化':'Minimize','最大化':'Maximize','关闭':'Close','取消':'Cancel',
  '管理':'Manage','热键列表':'Hotkeys','冲突检测':'Conflict Check','系统':'System',
  '操作历史':'History','设置':'Settings','关于':'About',
  '深色模式，点击切换到跟随系统':'Dark mode. Click to switch to System.',
  '跟随系统，点击切换到浅色模式':'System mode. Click to switch to Light.',
  '浅色模式，点击切换到深色模式':'Light mode. Click to switch to Dark.',
  '深色模式':'Dark mode','跟随系统':'Follow system','浅色模式':'Light mode',
    '系统热键':'System Hotkeys','刷新':'Refresh',
  '搜索热键、应用、路径':'Search hotkeys, apps, paths','搜索热键、应用、路径…':'Search hotkeys, apps, paths…',
  '快捷键':'Shortcut','应用':'App','状态':'Status','程序路径':'Program path','操作':'Actions',
  '已占用':'In use','打开路径':'Open path','该热键未提供程序路径':'This hotkey has no program path',
  '没有找到匹配的热键。':'No matching hotkeys found.','正在占用此热键':'Occupying this hotkey',
  '释放热键':'Release hotkey','修改热键':'Modify hotkey','打开位置':'Open location','复制路径':'Copy path','查看详细信息':'View details',
  '进程名称':'Process name','文件路径':'File path','窗口标题':'Window title','公司信息':'Company','文件描述':'File description',
  '释放热键为临时操作':'Releasing a hotkey is temporary','释放后，对应应用可能会重新注册该快捷键。':'The app may register this shortcut again after release.',
  '返回':'Back','热键详情':'Hotkey details','按住型占用':'Press-and-hold',
  '基本信息':'Basic information','程序名称':'Program name','进程路径':'Process path','文件版本':'File version',
  '快捷键类型':'Shortcut type','注册状态':'Registration status','已注册（当前正在占用）':'Registered (currently in use)',
  '高级信息':'Advanced information','HWND（窗口句柄）':'HWND (window handle)','线程 ID':'Thread ID','热键对象':'Hotkey object','创建时间':'Created',
  '在热键列表中定位':'Locate in hotkey list',
  '输入快捷键组合':'Enter a shortcut combination','快捷键组合，点击后按下按键':'Shortcut combination. Click and press keys.',
  '选择或按下快捷键':'Select or press a shortcut','清空':'Clear','清空快捷键':'Clear shortcut',
  '屏幕键盘':'On-screen keyboard','打开屏幕键盘':'Open on-screen keyboard','检测中…':'Checking…','开始检测':'Check now',
  '键盘':'Keyboard','退格':'Backspace','右 Alt':'Right Alt','向左':'Left','向上':'Up','向右':'Right','向下':'Down',
  '检测结果':'Result','检测完成':'Complete','未开始':'Not started','重新检测':'Check again','检测进度':'Check progress',
  '正在检测':'Checking','等待检测':'Waiting','该快捷键组合可用':'This shortcut is available','复制组合键':'Copy shortcut',
  '该快捷键已被占用':'This shortcut is already in use','未知应用':'Unknown app','查看占用详情':'View usage details',
  '进程 PID / TID':'Process PID / TID',
  '当前扫描方式只能确认组合键被占用，无法识别所属程序。':'Current scan mode can confirm the shortcut is in use but cannot identify the program.',
  '时间范围':'Time range','近 7 天':'Last 7 days','近 30 天':'Last 30 days','全部记录':'All records',
  '全部操作':'All','搜索操作历史':'Search history','搜索应用名称、快捷键或操作结果…':'Search app, shortcut or result…',
  '清空搜索':'Clear search','时间':'Time','操作类型':'Type','结果':'Result','查看详情':'View details',
  '还没有操作记录':'No history yet','没有符合条件的记录':'No matching records','去冲突检测':'Go to Conflict Check','清除筛选':'Clear filters',
  '操作历史分页':'History pages','上一页':'Previous','下一页':'Next','每页':'Per page','每页条数':'Items per page','条':'items',
  '今日统计':'Today','今日释放热键':'Released today','今日修改热键':'Modified today','今日冲突检测':'Conflict checks today',
  '次':'times','较昨日':'vs yesterday','操作结果统计':'Result summary','次操作':'operations',
  '操作成功':'Succeeded','操作失败':'Failed','发现冲突':'Conflicts found',
  '语言':'Language','界面语言':'Interface language','常规':'General','开机自动启动':'Launch at startup',
  '启动时自动扫描':'Scan on startup','显示':'Display','显示系统热键':'Show system hotkeys','显示高级信息':'Show advanced info',
  '安全确认':'Safety confirmation','删除前二次确认':'Confirm before deleting','保护系统关键热键':'Protect critical system hotkeys',
  '版本':'Version','新版本':'New version','检查中…':'Checking…','检查更新':'Check for updates',
  '帮助与反馈':'Help & feedback','使用帮助':'Help','复制反馈邮箱':'Copy feedback email','问题反馈':'Feedback',
  '提交 Issue':'Submit an issue','更新日志':'Changelog','开源仓库':'Source code','官方网站':'Website',
  '版本信息':'Version information','版本号':'Version','发布通道':'Release channel','免费版':'Free',
  '运行环境':'Runtime','检测模式':'Detection mode','用户交流群':'Community','用户交流群二维码':'Community QR code',
  '二维码待添加':'QR code coming soon','© 2026 深圳市曜构智能科技有限公司':'© 2026 Shenzhen Yaogou Intelligent Technology Co., Ltd.',
  '当前热键':'Current shortcut','所属应用':'Application','新的热键':'New shortcut','未检测到冲突':'No conflicts detected',
  '修改方式':'Modification method','应用适配修改（推荐）':'App adapter change (Recommended)','仅释放热键（可能失效）':'Release hotkey only (may stop working)',
  '实验重映射（测试中）':'Experimental remapping (testing)','保存修改':'Save changes',
  '确认释放热键？':'Release this hotkey?','将释放':'This will release','，当前应用':'. The current app',
  '可能在重启后重新注册该热键。':'may register this shortcut again after restart.','确认释放':'Release',
  '操作详情':'Operation details','操作时间':'Time','进程':'Process','说明':'Details','复制快捷键':'Copy shortcut','在列表中定位':'Locate in list',
  '发现新版本':'New version found','更新内容':"What's new",'不再提醒':"Don't remind again",'下载安装包':'Download installer',
  '交互原型':'Interactive prototype','待检测':'Pending','驱动模式':'Driver mode','不支持的系统':'Unsupported system',
  '用户态探测':'User-mode probe','就绪':'Ready','未知':'Unknown',
  '用户态探测（仅确认占用）':'User-mode probe (occupancy only)','全局热键（系统级）':'Global hotkey (system-level)',
  '按住型热键':'Press-and-hold hotkey','全局热键':'Global hotkey',
  '微信':'WeChat','企业微信':'WeCom','豆包':'Doubao','飞书':'Feishu','资源管理器':'File Explorer',
  'Windows 系统进程':'Windows System Process','Windows 外壳宿主':'Windows Shell Host','桌面窗口管理器':'Desktop Window Manager',
  '腾讯电脑管家':'Tencent PC Manager','网易有道翻译':'Youdao Translator','有道词典':'Youdao Dictionary',
  '腾讯':'Tencent','网易':'NetEase','腾讯科技（深圳）有限公司':'Tencent Technology (Shenzhen) Co., Ltd.',
  '未知 / 未知':'Unknown / Unknown','暂无法识别所属程序':'Unable to identify the program',
  '发语音消息（按住 右 Alt）':'Send voice message (hold Right Alt)','语音输入文字（按住 Ctrl + Win）':'Voice-to-text (hold Ctrl + Win)',
  '成功':'Succeeded','失败':'Failed','无冲突':'No conflict','检测失败':'Check failed',
  '未发现占用程序':'No occupying program found','未识别应用':'Unidentified app','系统全局可用':'Available system-wide',
  '持平':'Flat','已释放该热键。':'The hotkey was released.','释放未完成。':'Release was not completed.',
  '已修改热键。':'The hotkey was modified.','修改未完成。':'Modification was not completed.',
  '该组合在系统全局可用。':'This combination is available system-wide.',
  '该组合已被占用或已被 Windows 保留。':'This combination is in use or reserved by Windows.',
  '冲突检测未完成。':'Conflict check was not completed.',
  '已开启':'enabled','已关闭':'disabled',
  '无法修改开机启动':'Unable to change launch at startup',
  '开机启动已开启，但界面状态未同步':'Launch at startup is enabled, but the UI state is out of sync',
  '开机启动设置未生效，可能被安全软件拦截':'Launch at startup did not take effect. It may be blocked by security software.',
  '本地热键服务尚未连接':'Local hotkey service is not connected','本地服务尚未连接':'Local service is not connected',
  '当前热键仅确认占用，无法修改或释放':'This hotkey is only confirmed as occupied and cannot be modified or released',
  '当前热键仅确认占用，无法释放':'This hotkey is only confirmed as occupied and cannot be released',
  '该热键受系统保护':'This hotkey is protected by system protection',
  '该热键不在当前列表中，请先刷新热键列表':'This hotkey is not in the current list. Refresh the hotkey list first.',
  '通用修改需要对应的应用适配器，当前版本暂未启用':'Generic modification requires an app adapter and is not enabled yet',
  '已保存修改（交互原型模拟）':'Changes saved (interactive prototype simulation)',
  '已保存修改（交互原型模拟）。':'Changes saved (interactive prototype simulation).',
  '释放热键失败':'Failed to release hotkey','扫描未完成':'Scan did not complete',
  '请先输入或按下一个快捷键组合':'Enter or press a shortcut combination first',
  '无法识别这个组合，请重新按下快捷键':'Unrecognized combination. Press the shortcut again.',
  '检测超时':'Check timed out','冲突检测失败':'Conflict check failed',
  '检查更新失败':'Update check failed','无法连接更新服务器':'Unable to connect to the update server',
  '暂无可用的安装包':'No installer is available','复制失败':'Copy failed','程序':'program',
  '无法打开程序位置':'Unable to open program location','无法打开许可说明文件。':'Unable to open the license file.',
  '当前没有可用的程序路径':'No program path available','当前热键未提供程序路径':'This hotkey has no program path',
  '已复制程序路径':'Program path copied','已复制':'Copied','反馈邮箱已复制：':'Feedback email copied: ',
  '复制失败，请手动复制：':'Copy failed. Copy manually: ',
  '热键服务当前不可用。':'The hotkey service is currently unavailable.',
  '进程路径不可用。':'The process path is unavailable.',
  '无法打开进程所在位置。':'Unable to open the process location.',
  '无法写入开机启动项，请检查系统权限或安全软件拦截。':'Unable to write the startup entry. Check system permissions or security software.',
  '开机启动仅支持 Windows 系统。':'Launch at startup is only supported on Windows.',
  '无法确定程序路径，开机启动未修改。':'Unable to determine the program path. Launch at startup was not changed.',
  '开机启动设置未生效。':'Launch at startup did not take effect.',
  '设置内容格式无效。':'Invalid settings format.','无法定位设置文件目录。':'Unable to locate the settings folder.',
  '无法写入设置文件。':'Unable to write the settings file.','设置文件保存失败。':'Failed to save the settings file.',
  '文件路径不合法。':'Invalid file path.','许可说明文件不存在，请重新安装。':'The license file is missing. Reinstall the app.',
  'HotKeyHub 目前仅支持 Windows 系统。':'HotKeyHub currently supports Windows only.',
  '热键标识不完整，出于安全考虑已阻止释放。':'Incomplete hotkey identifier. Release was blocked for safety.',
  '当前 Windows 版本尚未通过 HotKeyHub 驱动的兼容性验证，出于安全考虑已阻止释放。':'This Windows version has not passed HotKeyHub driver compatibility verification. Release was blocked for safety.',
  '未知的驱动后端，释放操作已阻止。':'Unknown driver backend. Release was blocked.',
  '该快捷方式包含不支持的按键或修饰键。':'This shortcut contains unsupported keys or modifiers.',
  '未找到正在运行的热键驱动。':'No running hotkey driver was found.','没有访问热键驱动的权限。':'No permission to access the hotkey driver.',
  '热键驱动正被占用。':'The hotkey driver is busy.','测试驱动返回的数据不完整。':'The test driver returned incomplete data.',
  '测试驱动返回了无效的热键记录数量。':'The test driver returned an invalid hotkey count.',
  '无法释放热键：':'Failed to release hotkey: ','释放真实热键失败：':'Failed to release the real hotkey: ',
  'Windows 拒绝了该快捷方式：':'Windows rejected the shortcut: ',
  '无法连接热键驱动（错误码 ':'Unable to connect to the hotkey driver (error code ',
  '测试驱动读取失败（错误码 ':'Failed to read the test driver (error code ',
  '测试驱动已连接，但无法解析当前 Windows 版本的热键表。':'The test driver is connected, but the hotkey table for this Windows version could not be parsed.'
};
let CURRENT_LANG=DEFAULT_LANGUAGE;
function tr(text){
  const value=String(text??'');
  if(CURRENT_LANG==='zh')return value;
  return Object.prototype.hasOwnProperty.call(I18N_EN,value)?I18N_EN[value]:value;
}
function trNative(message){
  const value=String(message??'');
  if(CURRENT_LANG==='zh'||!value)return value;
  if(Object.prototype.hasOwnProperty.call(I18N_EN,value))return I18N_EN[value];
  if(value.startsWith('无法连接热键驱动（错误码 '))return trNativePrefix(value,'无法连接热键驱动（错误码 ','Unable to connect to the hotkey driver (error code ');
  if(value.startsWith('测试驱动读取失败（错误码 '))return trNativePrefix(value,'测试驱动读取失败（错误码 ','Failed to read the test driver (error code ');
  for(const prefix of ['无法释放热键：','释放真实热键失败：','Windows 拒绝了该快捷方式：','安装失败：','卸载失败：']){
    if(value.startsWith(prefix)){
      const tail=value.slice(prefix.length);
      return tr(prefix)+tail;
    }
  }
  return value;
}
function trNativePrefix(value,zhPrefix,enPrefix){
  const tail=value.slice(zhPrefix.length);
  return enPrefix+tail.replace('）：','): ');
}
function readStoredLanguage(){
  try{
    const raw=window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if(raw){
      const saved=JSON.parse(raw);
      if(saved&&(saved.language==='zh'||saved.language==='en'))return saved.language;
    }
  }catch(error){}
  try{
    const direct=window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if(direct==='zh'||direct==='en')return direct;
  }catch(error){}
  return DEFAULT_LANGUAGE;
}
const SYSTEM_PROCESS_NAMES=new Set(['explorer','csrss','shellhost','dwm','svchost','winlogon']);
function readStoredSettings(){
  try{
    const saved=JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)||'{}');
    const settings={...DEFAULT_SETTINGS};
    if(!saved||typeof saved!=='object')return settings;
    for(const key of Object.keys(DEFAULT_SETTINGS)){
      if(typeof saved[key]==='boolean')settings[key]=saved[key];
    }
    return settings;
  }catch(error){
    return {...DEFAULT_SETTINGS};
  }
}
function isSystemHotkey(item){
  const exe=normalizeSearchText(item?.exe||'').replace(/\.exe$/,'');
  const type=String(item?.type||'');
  const app=String(item?.app||'');
  return SYSTEM_PROCESS_NAMES.has(exe)||type.includes('系统')||app.startsWith('Windows');
}
const makeShortcutKey=(label,value=label,options={})=>({label,value,...options});
const makeShortcutModifier=label=>makeShortcutKey(label,label,{modifier:true});
const SHORTCUT_KEYBOARD_MAIN_ROWS=[
  [makeShortcutKey('Esc'),...Array.from({length:12},(_,index)=>makeShortcutKey('F'+(index+1)))],
  [makeShortcutKey('`','Backquote'),...Array.from({length:9},(_,index)=>makeShortcutKey(String(index+1))),makeShortcutKey('0'),makeShortcutKey('-','Minus'),makeShortcutKey('=','Equals'),makeShortcutKey('退格','Backspace',{grow:1.8,icon:'backspace'})],
  [makeShortcutKey('Tab','Tab',{grow:1.5}),...['Q','W','E','R','T','Y','U','I','O','P'].map(value=>makeShortcutKey(value)),makeShortcutKey('[','BracketLeft'),makeShortcutKey(']','BracketRight'),makeShortcutKey('\\','Backslash',{grow:1.5})],
  [makeShortcutKey('Caps','CapsLock',{grow:1.8}),...['A','S','D','F','G','H','J','K','L'].map(value=>makeShortcutKey(value)),makeShortcutKey(';','Semicolon'),makeShortcutKey("'",'Quote'),makeShortcutKey('Enter','Enter',{grow:1.8})],
  [makeShortcutModifier('Shift'),...['Z','X','C','V','B','N','M'].map(value=>makeShortcutKey(value)),makeShortcutKey(',','Comma'),makeShortcutKey('.','Period'),makeShortcutKey('/','Slash'),makeShortcutModifier('Shift')],
  [makeShortcutModifier('Ctrl'),makeShortcutModifier('Win'),makeShortcutModifier('Alt'),makeShortcutKey('Space','Space',{grow:5}),makeShortcutKey('右Alt','右 Alt',{modifier:true}),makeShortcutModifier('Win'),makeShortcutKey('Menu'),makeShortcutModifier('Ctrl')]
];
const SHORTCUT_KEYBOARD_NAVIGATION_KEYS=[
  makeShortcutKey('Insert'),makeShortcutKey('Home'),makeShortcutKey('Page Up','PageUp'),
  makeShortcutKey('Delete'),makeShortcutKey('End'),makeShortcutKey('Page Down','PageDown'),
  makeShortcutKey('Print Screen','PrintScreen'),makeShortcutKey('Scroll Lock','ScrollLock'),makeShortcutKey('Pause'),
  makeShortcutKey('向左','ArrowLeft',{icon:'arrow-left'}),makeShortcutKey('向上','ArrowUp',{icon:'arrow-up'}),makeShortcutKey('向右','ArrowRight',{icon:'arrow-right'}),
  makeShortcutKey('向下','ArrowDown',{icon:'arrow-down'})
];
const SHORTCUT_KEYBOARD_NUMPAD_KEYS=[
  makeShortcutKey('Num Lock','NumLock'),makeShortcutKey('Num /','NumpadDivide'),makeShortcutKey('Num *','NumpadMultiply'),makeShortcutKey('Num -','NumpadSubtract'),
  ...[7,8,9].map(value=>makeShortcutKey('Num '+value,'Numpad'+value)),makeShortcutKey('Num +','NumpadAdd',{tall:true}),
  ...[4,5,6].map(value=>makeShortcutKey('Num '+value,'Numpad'+value)),
  ...[1,2,3].map(value=>makeShortcutKey('Num '+value,'Numpad'+value)),makeShortcutKey('Num Enter','NumpadEnter',{tall:true}),
  makeShortcutKey('Num 0','Numpad0',{wide:true}),makeShortcutKey('Num .','NumpadDecimal')
];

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

const NATIVE_MODIFIER_KEYS={
  ctrl:{bit:2,vk:0x11},control:{bit:2,vk:0x11},
  alt:{bit:1,vk:0x12},menu:{bit:1,vk:0x12},
  '右alt':{bit:1,vk:0xA5},rightalt:{bit:1,vk:0xA5},ralt:{bit:1,vk:0xA5},altright:{bit:1,vk:0xA5},
  shift:{bit:4,vk:0x10},
  win:{bit:8,vk:0x5B},windows:{bit:8,vk:0x5B},meta:{bit:8,vk:0x5B}
};
const NATIVE_PUNCTUATION_KEYS={
  ';':186,':':186,'/':191,'?':191,'`':192,'~':192,'-':189,'_':189,'=':187,
  '[':219,'{':219,']':221,'}':221,'\\':220,'|':220,"'":222,'"':222,
  ',':188,'<':188,'.':190,'>':190
};
// 按住型热键（例如微信“按住 Ctrl + Win 语音输入”）由软件用键盘钩子或轮询实现，
// 不注册到系统，RegisterHotKey 探测不到，只能靠“软件在运行 + 其默认设置”判断。
const KNOWN_HOLD_HOTKEYS=[
  {
    exe:/^(weixin|wechat)\.exe$/i,
    app:'微信',
    feature:'发语音消息（按住 右 Alt）',
    modifiers:0,
    virtualKey:0xA5
  },
  {
    exe:/^(weixin|wechat)\.exe$/i,
    app:'微信',
    feature:'语音输入文字（按住 Ctrl + Win）',
    modifiers:2,
    virtualKey:0x5B
  }
];
function matchKnownHoldHotkey(shortcut,hotkeys){
  if(!shortcut)return null;
  const running=items=>items.find(item=>KNOWN_HOLD_HOTKEYS.some(hold=>hold.exe.test(String(item?.exe||''))));
  for(const hold of KNOWN_HOLD_HOTKEYS){
    if(hold.modifiers!==shortcut.modifiers||hold.virtualKey!==shortcut.virtualKey)continue;
    const owner=running(hotkeys);
    if(!owner)continue;
    return {
      ownerKnown:true,
      holdType:true,
      ownerId:owner.id,
      app:hold.app,
      exe:owner.exe||'',
      path:owner.path||'',
      pid:owner.pid||'',
      company:owner.company||'',
      desc:hold.feature,
      hotkey:hold.feature
    };
  }
  return null;
}
// 修饰键也可以当主键用：例如 Ctrl + Win 按“按住 Ctrl 再按 Win”注册，
// 单独 F7、单独 Win 这类只有一个修饰键的组合同样按这种方式换算。
function parseNativeShortcut(value){
  const parts=String(value??'').split('+').map(x=>x.trim());
  if(!parts.length||parts.some(x=>!x))return null;
  let modifiers=0;
  let virtualKey=0;
  let trailingModifier=null;
  const keyMap={
    space:32,tab:9,enter:13,return:13,esc:27,escape:27,
    left:37,arrowleft:37,up:38,arrowup:38,right:39,arrowright:39,down:40,arrowdown:40,
    delete:46,backspace:8,insert:45,home:36,end:35,pageup:33,pagedown:34,
    capslock:20,printscreen:44,pause:19,scrolllock:145,numlock:144,menu:93,
    backquote:192,minus:189,equals:187,bracketleft:219,bracketright:221,backslash:220,
    semicolon:186,quote:222,comma:188,period:190,slash:191,
    numpad0:96,numpad1:97,numpad2:98,numpad3:99,numpad4:100,numpad5:101,
    numpad6:102,numpad7:103,numpad8:104,numpad9:105,
    numpadmultiply:106,numpadadd:107,numpadsubtract:109,numpaddecimal:110,numpaddivide:111,numpadenter:13
  };
  for(let index=0;index<parts.length;index++){
    const rawKey=parts[index];
    const key=rawKey.toLowerCase().replace(/\s+/g,'');
    const modifier=NATIVE_MODIFIER_KEYS[key];
    if(modifier){
      if(index===parts.length-1){trailingModifier=modifier;break;}
      modifiers|=modifier.bit;
      continue;
    }
    if(index!==parts.length-1)return null;
    if(/^[a-z]$/.test(key))virtualKey=key.charCodeAt(0)-96+64;
    else if(/^[0-9]$/.test(key))virtualKey=key.charCodeAt(0);
    else if(/^f([1-9]|1[0-9]|2[0-4])$/.test(key))virtualKey=111+Number(key.slice(1));
    else if(keyMap[key]!==undefined)virtualKey=keyMap[key];
    else if(NATIVE_PUNCTUATION_KEYS[rawKey]!==undefined)virtualKey=NATIVE_PUNCTUATION_KEYS[rawKey];
    else return null;
  }
  if(trailingModifier)virtualKey=trailingModifier.vk;
  return virtualKey?{modifiers,virtualKey}:null;
}

function normalizeSearchText(value){
  return String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
}

function normalizeHotkey(value){
  return String(value??'').split('+').map(x=>normalizeSearchText(x)).filter(Boolean).join('+');
}

function startOfDayTimestamp(value=Date.now()){
  const date=new Date(value);
  date.setHours(0,0,0,0);
  return date.getTime();
}

function historyTimestamp(entry){
  const createdAt=Number(entry?.createdAt);
  if(Number.isFinite(createdAt)&&createdAt>0)return createdAt;
  const raw=String(entry?.time??'').trim();
  if(!raw)return 0;
  const parsed=Date.parse(raw.replace(/\//g,'-').replace(' ','T'));
  return Number.isFinite(parsed)?parsed:0;
}

function formatHistoryTime(value=new Date()){
  const date=value instanceof Date?value:new Date(value);
  if(Number.isNaN(date.getTime()))return String(value??'');
  const pad=part=>String(part).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatMonthDay(value){
  const date=new Date(value);
  return `${date.getMonth()+1}.${date.getDate()}`;
}

function normalizeHistoryItems(parsed){
  if(!Array.isArray(parsed))return [];
  return parsed
    .filter(item=>item&&typeof item==='object')
    .map((item,index)=>{
      const keys=Array.isArray(item.keys)
        ? item.keys.map(part=>String(part)).filter(Boolean)
        : String(item.keys??'').split('+').map(part=>part.trim()).filter(Boolean);
      return {...item,keys,id:item.id||('legacy-history-'+index)};
    })
    .slice(0,HISTORY_LIMIT);
}

function parseHistoryJson(raw){
  try{
    return normalizeHistoryItems(typeof raw==='string'?JSON.parse(raw):raw);
  }catch(error){
    return [];
  }
}

function loadStoredHistory(){
  try{
    return parseHistoryJson(localStorage.getItem(HISTORY_STORAGE_KEY)||'[]');
  }catch(error){
    return [];
  }
}

function persistHistory(items,bridge=null){
  try{
    const compact=(Array.isArray(items)?items:[])
      .slice(0,HISTORY_LIMIT)
      // 图标是体积较大的 data URL，历史列表用进程名回退图标即可，避免占用过多存储。
      .map(({iconSource,...rest})=>rest);
    const raw=JSON.stringify(compact);
    try{localStorage.setItem(HISTORY_STORAGE_KEY,raw)}catch(error){}
    if(bridge&&typeof bridge.saveOperationHistory==='function'){
      try{bridge.saveOperationHistory(raw)}catch(error){}
    }
  }catch(error){}
}

// 应用名统一显示为不带扩展名的形式：驱动全量枚举时 app 来自进程路径的文件名（Doubao），
// 用户态探测回退时 app 直接取进程名（csrss.exe），不归一化同一列里会出现两种写法。
// 常见进程同时映射为中文名，搜索仍可继续用 exe 名命中。
const APP_DISPLAY_NAMES={
  weixin:'微信',wxwork:'企业微信',wechat:'微信',doubao:'豆包',feishu:'飞书',lark:'飞书',
  explorer:'资源管理器',csrss:'Windows 系统进程',shellhost:'Windows 外壳宿主',dwm:'桌面窗口管理器',
  windowsterminal:'Windows Terminal',workbuddy:'WorkBuddy','workbuddy-app':'WorkBuddy'
};
function normalizeAppName(value){
  const base=String(value??'').replace(/\.exe$/i,'').trim();
  return APP_DISPLAY_NAMES[base.toLowerCase()]||base;
}

// 保留程序原图。没有原图或图片解码失败时，各处统一按进程类别显示图形。
const APPLICATION_ICONS = new Map([
  ['csrss', 'system'], ['system', 'system'], ['shellhost', 'system'], ['dwm', 'system'],
  ['svchost', 'system'], ['winlogon', 'system'], ['explorer', 'folder'],
  ['minihomepagepro', 'shield'], ['weixin', 'chat'], ['wechat', 'chat'], ['wxwork', 'chat'],
  ['tim', 'chat'], ['photoshop', 'image'], ['gamebar', 'gamepad'], ['youdaodict', 'book'],
  ['chrome', 'globe'], ['msedge', 'globe'], ['firefox', 'globe']
]);

function fallbackIcon(item) {
  if (item?.app === '—' && item.result === '无冲突') return 'success';
  const name = normalizeSearchText(item?.exe || item?.app).replace(/\.exe$/, '');
  if (!name || name === '未知应用' || name === '—') return 'unknown';
  return APPLICATION_ICONS.get(name) || 'app';
}

document.addEventListener('alpine:init', () => {
  Alpine.directive('app-icon', (element, { expression }, { evaluateLater, effect }) => {
    const getItem = evaluateLater(expression);
    element.setAttribute('aria-hidden', 'true');
    effect(() => getItem(item => {
      const source = item?.iconSource;
      const name = fallbackIcon(item);
      const showFallback = () => {
        const icon = document.createElement('hk-icon');
        icon.setAttribute('name', name);
        element.dataset.fallback = name;
        element.replaceChildren(icon);
      };
      if (!source) return showFallback();

      const image = new Image();
      image.alt = '';
      image.onerror = () => {
        // 详情可能已经切换到了另一条热键。
        if (image.parentNode === element) showFallback();
      };
      delete element.dataset.fallback;
      element.replaceChildren(image);
      image.src = source;
    }));
  });
});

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
    page:new URLSearchParams(location.search).get('page')||'list', selectedId:1, detailItem:null, search:'', searchShortcut:'', modifyOpen:false, releaseOpen:false,
    toast:'', toastIcon:'info', conflictInput:'', conflictResult:null, historyFilter:'all', shortcutKeyboardOpen:false, shortcutKeyboardTarget:'conflict',
    appInfo:{version:'',osLabel:'',arch:'',windowsBuild:'',backend:'',backendLabel:'',elevated:false},
    historySearch:'', historyRange:'all', historyPage:1, historyPageSize:10, historyDetail:null, historyDetailOpen:false,
    showUnfinished:new URLSearchParams(location.search).has('unfinished'),
    conflictState:'idle', conflictChecking:false, conflictProgressing:false, conflictTimeout:null, conflictProgressTimer:null, conflictRequestId:0,
    nativeMode:false, nativeBridge:null, theme:'light', themeMode:'system', language:DEFAULT_LANGUAGE,
    update:{phase:'idle',current:'',latest:'',notes:[],url:'',error:''}, updateOpen:false, updateChecker:null, dismissedUpdateVersions:[],
    githubUrl:GITHUB_REPO_URL, githubIssuesUrl:GITHUB_ISSUES_URL, githubReleasesUrl:GITHUB_RELEASES_URL, productSiteUrl:PRODUCT_SITE_URL, companySiteUrl:COMPANY_SITE_URL,
    settings:{...DEFAULT_SETTINGS},
    hotkeys:[
      {id:1,keys:['Alt'],app:'腾讯电脑管家',exe:'MiniHomePagePro.exe',pid:'65208 / 63612',path:'C:\\Users\\22567\\QOPCMgr\\18.2.30648.204\\MiniHomePagePro.exe',window:'腾讯电脑管家 - 实时防护中',company:'腾讯科技（深圳）有限公司',desc:'腾讯电脑管家',version:'18.2.30648.204',type:'全局热键（系统级）',hotkeyId:'0x000003F2 (1010)',hwnd:'0x0018053A (1575226)',thread:'63612',object:'RegisterHotKey (User32.dll)',created:'2025-05-24 14:32:18'},
      {id:2,keys:['Alt','A'],app:'微信',exe:'Weixin.exe',pid:'19748 / 19796',path:'C:\\Program Files\\Tencent\\WeChat\\Weixin.exe',window:'微信',company:'腾讯科技（深圳）有限公司',desc:'微信',version:'4.0.5',type:'全局热键',hotkeyId:'0x00007141',hwnd:'0x009E0F44',thread:'19796',object:'RegisterHotKey (User32.dll)',created:'2025-06-02 09:25:40'},
      {id:3,keys:['Ctrl','Alt','A'],app:'TIM',exe:'TIM.exe',pid:'41292 / 41656',path:'C:\\Program Files (x86)\\Tencent\\TIM\\Bin\\TIM.exe',window:'TIM',company:'腾讯',desc:'TIM',version:'3.5.0',type:'全局热键',hotkeyId:'0x0000C09F',hwnd:'0x00000000',thread:'41656',object:'RegisterHotKey (User32.dll)',created:'2025-06-10 11:08:11'},
      {id:4,keys:['Alt','1'],app:'Adobe Photoshop',exe:'Photoshop.exe',pid:'28708 / 81256',path:'C:\\Program Files\\Adobe\\Adobe Photoshop 2025\\Photoshop.exe',window:'Adobe Photoshop 2025',company:'Adobe',desc:'Adobe Photoshop',version:'26.4',type:'全局热键',hotkeyId:'0x616C7431',hwnd:'0x00000000',thread:'81256',object:'RegisterHotKey (User32.dll)',created:'2025-06-14 12:22:01'},
      {id:5,keys:['Win','Alt','G'],app:'Xbox Game Bar',exe:'GameBar.exe',pid:'33604 / 11220',path:'C:\\Windows\\System32\\GameBar.exe',window:'Xbox Game Bar',company:'Microsoft Corporation',desc:'Xbox Game Bar',version:'7.224',type:'系统热键',hotkeyId:'0x0000B102',hwnd:'0x00000000',thread:'11220',object:'RegisterHotKey (User32.dll)',created:'2025-06-15 15:04:27'},
      {id:6,keys:['Ctrl','Alt','F'],app:'网易有道翻译',exe:'YoudaoDict.exe',pid:'25912 / 15604',path:'C:\\Users\\22567\\AppData\\Local\\youdao\\dict\\Application\\YoudaoDict.exe',window:'网易有道翻译',company:'网易',desc:'有道词典',version:'11.0',type:'全局热键',hotkeyId:'0x00000129',hwnd:'0x00000000',thread:'15604',object:'RegisterHotKey (User32.dll)',created:'2025-06-16 08:42:19'}
    ],
    history:[
      {time:'2026-12-13 14:32:21',type:'release',typeName:'释放热键',keys:['Alt'],app:'腾讯电脑管家',exe:'MiniHomePagePro.exe',result:'成功'},
      {time:'2026-12-13 13:15:03',type:'modify',typeName:'修改热键',keys:['Ctrl','Alt','A'],app:'TIM',exe:'TIM.exe',result:'成功'},
      {time:'2026-12-13 11:47:56',type:'modify',typeName:'修改热键',keys:['Alt','W'],app:'微信',exe:'Weixin.exe',result:'失败'},
      {time:'2026-12-13 11:20:12',type:'conflict',typeName:'冲突检测',keys:['Ctrl','Alt','S'],app:'Google Chrome',exe:'chrome.exe',result:'无冲突'},
      {time:'2026-12-13 10:05:17',type:'release',typeName:'释放热键',keys:['Win','G'],app:'Xbox Game Bar',exe:'GameBar.exe',result:'成功'},
      {time:'2026-12-12 18:33:09',type:'modify',typeName:'修改热键',keys:['Ctrl','Alt','F'],app:'网易有道翻译',exe:'YoudaoDict.exe',result:'成功'},
      {time:'2026-12-12 16:21:44',type:'conflict',typeName:'冲突检测',keys:['Alt','1'],app:'Adobe Photoshop',exe:'Photoshop.exe',result:'发现冲突'},
      {time:'2026-12-12 14:12:36',type:'release',typeName:'释放热键',keys:['Alt','Space'],app:'Windows 系统',exe:'explorer.exe',result:'成功'}
    ],
    get shortcutKeyboardMainRows(){
      return SHORTCUT_KEYBOARD_MAIN_ROWS.map(row=>row.map(key=>({
        ...key,
        label:tr(key.label),
        value:key.value==='右 Alt'?tr('右 Alt'):key.value
      })));
    },
    get shortcutKeyboardNavigationKeys(){
      return SHORTCUT_KEYBOARD_NAVIGATION_KEYS.map(key=>({...key,label:tr(key.label)}));
    },
    get shortcutKeyboardNumpadKeys(){
      return SHORTCUT_KEYBOARD_NUMPAD_KEYS;
    },
    get backendLabelText(){
      if(!this.nativeMode)return tr('交互原型');
      if(!this.appInfo.scanned)return tr('待检测');
      const code=String(this.appInfo.backend||'');
      if(code==='ready')return tr('驱动模式');
      if(code==='unsupported-platform')return tr('不支持的系统');
      if(['user-mode-probe','driver-unavailable','unsupported-windows-build','driver-io-error','protocol-mismatch','invalid-driver-response'].includes(code))return tr('用户态探测');
      if(code==='conflict-detected'||code==='invalid-request')return tr('就绪');
      return tr('未知');
    },
    get conflictRunning(){
      return this.conflictChecking||this.conflictProgressing;
    },
    t(text){
      const lang=this.language;
      CURRENT_LANG=lang;
      const value=String(text??'');
      if(lang==='zh')return value;
      return Object.prototype.hasOwnProperty.call(I18N_EN,value)?I18N_EN[value]:value;
    },
    nativeMessage(message){return trNative(message)},
    appName(item){
      const raw=typeof item==='string'?item:(item?.app||'');
      const value=String(raw??'').trim();
      if(!value||value==='—')return '';
      return tr(value);
    },
    displayPath(path){
      const value=String(path??'');
      return value?tr(value):value;
    },
    displayCompany(company){
      const value=String(company??'');
      return value?tr(value):value;
    },
    displayDesc(item){
      const value=String(item?.desc??'');
      if(!value)return '';
      if(value===item?.app)return this.appName(item);
      return tr(value);
    },
    displayType(type){
      const value=String(type??'');
      return value?tr(value):value;
    },
    conflictPathKnown(item){
      const path=String(item?.path??'');
      return Boolean(path)&&!path.includes('暂无法识别')&&!path.includes('Unable to identify');
    },
    conflictPidKnown(item){
      const pid=String(item?.pid??'');
      return Boolean(pid)&&!pid.includes('未知')&&!pid.includes('Unknown');
    },
    openPathTitle(item){
      const path=String(item?.path??'');
      return CURRENT_LANG==='en'?`Open ${path} in File Explorer`:`在资源管理器中打开 ${path}`;
    },
    historyTotalText(count){
      return CURRENT_LANG==='en'?`${count} record${count===1?'':'s'} total`:`共 ${count} 条记录`;
    },
    get selected(){
      if(this.page==='detail'&&this.detailItem)return this.detailItem;
      const items=this.page==='list'?this.filteredHotkeys:this.hotkeys;
      return items.find(x=>x.id===this.selectedId)||null;
    },
    get filteredHotkeys(){
      const visible=this.hotkeys.filter(item=>this.settings.showSystem||!isSystemHotkey(item));
      const q=normalizeSearchText(this.search);
      if(!q)return visible;
      const hotkeyQuery=normalizeHotkey(q);
      return visible
        .map((item,index)=>({
          item,
          index,
          hotkeyRank:hotkeySearchRank(item,hotkeyQuery),
          appRank:Math.min(searchFieldRank(item.app,q),searchFieldRank(this.appName(item),q)),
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
    get filteredHistory(){
      const q=normalizeSearchText(this.historySearch);
      const hotkeyQuery=normalizeHotkey(q);
      const range=this.historyRange==='all'?0:Math.max(1,Number(this.historyRange)||7);
      const cutoff=range?startOfDayTimestamp()-((range-1)*DAY_MS):0;
      return this.history
        .filter(entry=>entry&&typeof entry==='object')
        .filter(entry=>this.historyFilter==='all'||entry.type===this.historyFilter)
        .filter(entry=>!cutoff||historyTimestamp(entry)>=cutoff)
        .filter(entry=>{
          if(!q)return true;
          const fields=[entry.app,entry.exe,entry.typeName,entry.result,this.appName(entry),this.historyTypeName(entry),this.historyResultText(entry),this.historyDetailText(entry)];
          if(fields.some(value=>Number.isFinite(searchFieldRank(value,q))))return true;
          return Number.isFinite(hotkeySearchRank({keys:entry.keys},hotkeyQuery));
        })
        .slice()
        .sort((left,right)=>historyTimestamp(right)-historyTimestamp(left));
    },
    get currentHistoryPage(){
      return Math.min(Math.max(1,Number(this.historyPage)||1),this.historyPageCount);
    },
    get historyPageCount(){
      return Math.max(1,Math.ceil(this.filteredHistory.length/Math.max(1,Number(this.historyPageSize)||10)));
    },
    get pagedHistory(){
      const size=Math.max(1,Number(this.historyPageSize)||10);
      const start=(this.currentHistoryPage-1)*size;
      return this.filteredHistory.slice(start,start+size);
    },
    get historyPageItems(){
      const total=this.historyPageCount;
      const current=this.currentHistoryPage;
      if(total<=1)return total===1?[{label:'1',page:1,key:'page-1',ellipsis:false}]:[];
      if(total<=7)return Array.from({length:total},(_,index)=>({label:String(index+1),page:index+1,key:'page-'+(index+1),ellipsis:false}));
      const pages=new Set([1,total,current-2,current-1,current,current+1,current+2]);
      const sorted=[...pages].filter(page=>page>=1&&page<=total).sort((left,right)=>left-right);
      const out=[];
      let previous=0;
      for(const page of sorted){
        if(previous&&page-previous>1)out.push({label:'…',page:null,key:'ellipsis-'+page,ellipsis:true});
        out.push({label:String(page),page,key:'page-'+page,ellipsis:false});
        previous=page;
      }
      return out;
    },
    get todayLabel(){
      const date=new Date();
      if(CURRENT_LANG==='en'){
        try{return new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric'}).format(date)}catch(error){}
      }
      return `${date.getFullYear()}年${date.getMonth()+1}月${date.getDate()}日`;
    },
    get todayStats(){
      const today=startOfDayTimestamp();
      const yesterday=today-DAY_MS;
      const count=(type,dayStart)=>this.history.filter(entry=>entry.type===type&&historyTimestamp(entry)>=dayStart&&historyTimestamp(entry)<dayStart+DAY_MS).length;
      const release=count('release',today);
      const modify=count('modify',today);
      const conflict=count('conflict',today);
      return {
        release,modify,conflict,
        releaseDelta:release-count('release',yesterday),
        modifyDelta:modify-count('modify',yesterday),
        conflictDelta:conflict-count('conflict',yesterday)
      };
    },
    get weekRangeLabel(){
      const end=Date.now();
      const start=startOfDayTimestamp()-6*DAY_MS;
      return `${formatMonthDay(start)} - ${formatMonthDay(end)}`;
    },
    get weekStats(){
      const start=startOfDayTimestamp()-6*DAY_MS;
      const items=this.history.filter(entry=>historyTimestamp(entry)>=start);
      const success=items.filter(entry=>entry.result==='成功'||entry.result==='无冲突').length;
      const failed=items.filter(entry=>entry.result==='失败'||entry.result==='检测失败').length;
      const conflict=items.filter(entry=>entry.result==='发现冲突').length;
      const total=items.length;
      const counts=[success,failed,conflict];
      const rawPercent=counts.map(count=>total?count/total*100:0);
      const percentages=rawPercent.map(value=>Math.floor(value));
      if(total){
        const remainder=100-percentages.reduce((sum,value)=>sum+value,0);
        rawPercent
          .map((value,index)=>({index,fraction:value-percentages[index]}))
          .sort((left,right)=>right.fraction-left.fraction)
          .slice(0,Math.max(0,remainder))
          .forEach(entry=>{percentages[entry.index]+=1});
      }
      return {
        total,
        success:{count:success,percent:percentages[0]},
        failed:{count:failed,percent:percentages[1]},
        conflict:{count:conflict,percent:percentages[2]}
      };
    },
    get historyDetailCanLocate(){
      const detail=this.historyDetail;
      if(!detail)return false;
      const targetKeys=normalizeHotkey((detail.keys||[]).join('+'));
      return this.hotkeys.some(item=>{
        const sameKeys=Boolean(targetKeys)&&normalizeHotkey((item.keys||[]).join('+'))===targetKeys;
        const sameApp=Boolean(detail.app&&detail.app!=='—')&&item.app===detail.app;
        return sameKeys||sameApp;
      });
    },
    get conflictInputParts(){return String(this.conflictInput??'').split('+').map(part=>part.trim()).filter(Boolean).map(part=>tr(part))},
    get appVersion(){return this.update.current||this.appInfo?.version||PROTOTYPE_VERSION},
    applyLanguage(){
      document.documentElement.lang=this.language==='en'?'en':'zh-CN';
      document.title=tr('热键管家');
    },
    setLanguage(lang){
      const next=lang==='en'?'en':'zh';
      if(this.language===next)return;
      this.language=next;
      CURRENT_LANG=next;
      this.applyLanguage();
      this.persistSettings();
      this.notify(next==='en'?'Language switched to English':'已切换为中文','success');
    },
    initSettings(){
      this.language=readStoredLanguage();
      CURRENT_LANG=this.language;
      this.applyLanguage();
      this.settings=readStoredSettings();
      this.applySettings();
    },
    persistSettings(){
      const raw=JSON.stringify({...this.settings,language:this.language});
      try{
        window.localStorage.setItem(SETTINGS_STORAGE_KEY,raw);
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY,this.language);
      }catch(error){}
      if(this.nativeMode&&this.nativeBridge&&typeof this.nativeBridge.saveSettings==='function'){
        try{this.nativeBridge.saveSettings(raw)}catch(error){}
      }
    },
    setSetting(key,value){
      if(!(key in DEFAULT_SETTINGS))return;
      const next=Boolean(value);
      if(this.settings[key]===next)return;
      this.settings[key]=next;
      this.persistSettings();
      this.applySettings();
      const label=tr(SETTING_LABELS[key]);
      this.notify(CURRENT_LANG==='en'?label+(next?' enabled':' disabled'):label+(next?'已开启':'已关闭'));
      if(key==='startup')this.applyStartupSetting(next);
      if(key==='autoScan'&&next&&this.nativeMode&&this.hotkeys.length===0)this.refresh(true);
    },
    applySettings(){
      const root=document.documentElement;
      root.classList.toggle('hide-system-hotkeys',!this.settings.showSystem);
      root.classList.toggle('hide-advanced-info',!this.settings.showAdvanced);
    },
    applyStartupSetting(enabled){
      if(!this.nativeMode||!this.nativeBridge||typeof this.nativeBridge.setStartupEnabled!=='function')return;
      const revert=message=>{
        this.settings.startup=!enabled;
        this.persistSettings();
        this.notify(this.nativeMessage(message)||tr('无法修改开机启动'),'warning');
      };
      try{
        this.nativeBridge.setStartupEnabled(enabled,result=>{
          if(!result||result.ok===false){revert(result?.error);return}
          const actual=Boolean(result.enabled);
          if(actual!==enabled)revert(actual?tr('开机启动已开启，但界面状态未同步'):tr('开机启动设置未生效，可能被安全软件拦截'));
        });
      }catch(error){revert(tr('无法修改开机启动'))}
    },
    initTheme(){
      let mode=null;
      try{mode=localStorage.getItem('hotkeyhub-theme-mode')}catch(e){}
      if(mode!=='light'&&mode!=='dark'&&mode!=='system'){
        let legacy=null;
        try{legacy=localStorage.getItem('hotkeyhub-theme')}catch(e){}
        mode=(legacy==='dark'||legacy==='light')?legacy:'system';
      }
      this.applyThemeMode(mode,false);
      if(window.matchMedia){
        const media=window.matchMedia('(prefers-color-scheme: dark)');
        const onChange=()=>{if(this.themeMode==='system')this.applyThemeMode('system',false)};
        if(media.addEventListener)media.addEventListener('change',onChange);
        else if(media.addListener)media.addListener(onChange);
      }
    },
    resolveTheme(mode){
      if(window.__forcedTheme==='dark'||window.__forcedTheme==='light')return window.__forcedTheme;
      if(mode==='system')return (window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';
      return mode==='dark'?'dark':'light';
    },
    applyThemeMode(mode,persist=true){
      this.themeMode=mode;
      const theme=this.resolveTheme(mode);
      this.theme=theme;
      if(typeof document!=='undefined')document.documentElement.setAttribute('data-theme',theme);
      if(persist){
        try{
          localStorage.setItem('hotkeyhub-theme-mode',mode);
          localStorage.setItem('hotkeyhub-theme',theme);
        }catch(e){}
      }
      if(this.nativeBridge&&typeof this.nativeBridge.setWindowTheme==='function')this.nativeBridge.setWindowTheme(theme==='dark');
    },
    setThemeMode(mode){this.applyThemeMode(mode,true)},
    get themeIcon(){return this.themeMode==='dark'?'moon':(this.themeMode==='system'?'monitor':'sun')},
    get themeButtonTitle(){
      if(this.themeMode==='dark')return tr('深色模式，点击切换到跟随系统');
      if(this.themeMode==='system')return tr('跟随系统，点击切换到浅色模式');
      return tr('浅色模式，点击切换到深色模式');
    },
    cycleThemeMode(){
      const next=this.themeMode==='light'?'dark':(this.themeMode==='dark'?'system':'light');
      this.setThemeMode(next);
      this.notify(tr(next==='dark'?'深色模式':(next==='system'?'跟随系统':'浅色模式')));
    },
    windowAction(action){
      if(!this.nativeMode||!this.nativeBridge)return;
      const method={minimize:'minimizeWindow',maximize:'toggleMaximizeWindow',close:'closeWindow'}[action];
      if(method&&typeof this.nativeBridge[method]==='function')this.nativeBridge[method]();
    },
    beginWindowDrag(e){
      if(!this.nativeMode||!this.nativeBridge||e.button!==0)return;
      if(e.target.closest('button,input,a'))return;
      if(e.detail===2){
        if(typeof this.nativeBridge.toggleMaximizeWindow==='function')this.nativeBridge.toggleMaximizeWindow();
        return;
      }
      if(typeof this.nativeBridge.startWindowDrag==='function')this.nativeBridge.startWindowDrag();
    },
    init(){
      this.initSettings();
      this.initTheme();
      const storedHistory=loadStoredHistory();
      if(storedHistory.length)this.history=storedHistory;
      document.addEventListener('keydown',e=>{
        if(!(e.ctrlKey||e.metaKey)||String(e.key||'').toLowerCase()!=='f')return;
        if(this.page!=='list'&&this.page!=='detail')return;
        e.preventDefault();
        if(this.page!=='list')this.nav('list');
        setTimeout(()=>{const input=document.getElementById('hotkey-search');if(input){input.focus();input.select();}},0);
      });
      if(!isNativeHotkeyClient())return;
      this.nativeMode=true;
      this.hotkeys=[];
      this.history=[];
      this.selectedId=null;
      new QWebChannel(window.qt.webChannelTransport, channel=>{
        this.nativeBridge=channel.objects.hotkeyBridge;
        this.updateChecker=channel.objects.updateChecker;
        if(this.nativeBridge&&typeof this.nativeBridge.setWindowTheme==='function')this.nativeBridge.setWindowTheme(this.theme==='dark');
        this.loadNativeHistory();
        this.loadNativeSettings();
        this.syncStartupState();
        this.loadAppInfo();
        this.bindUpdateCheck();
        if(this.settings.autoScan)this.refresh(true);
      });
    },
    nav(p){this.page=p; this.modifyOpen=false; this.releaseOpen=false; this.shortcutKeyboardOpen=false; const main=document.querySelector('.main'); if(main)main.scrollTop=0; window.scrollTo(0,0); if(p==='about'&&this.nativeMode)this.loadAppInfo()},
    setHistoryFilter(filter){this.historyFilter=filter;this.historyPage=1},
    clearHistorySearch(){this.historySearch='';this.historyPage=1},
    resetHistoryFilters(){this.historyFilter='all';this.historySearch='';this.historyRange='all';this.historyPage=1},
    historyCount(type){return this.history.filter(entry=>type==='all'||entry.type===type).length},
    goHistoryPage(page){if(typeof page!=='number'||!Number.isFinite(page))return;this.historyPage=Math.min(Math.max(1,page),this.historyPageCount)},
    historyTypeIcon(type){return {release:'unlink',modify:'edit',conflict:'scan'}[type]||'history'},
    historyTypeName(entry){
      const type=String(entry?.type??'');
      const labels={release:'释放热键',modify:'修改热键',conflict:'冲突检测'};
      if(labels[type])return tr(labels[type]);
      return tr(entry?.typeName||type);
    },
    historyResultText(entry){
      const result=String(entry?.result??'');
      return result?tr(result):'—';
    },
    historyDetailText(entry){
      if(!entry)return '—';
      const detail=String(entry.detail??'').trim();
      if(detail)return trNative(detail);
      return this.historyDetailFallback(entry);
    },
    historyAppName(entry){
      if(!entry)return '—';
      const app=String(entry.app??'').trim();
      if(app&&app!=='—')return tr(app);
      const exe=String(entry.exe??'').trim();
      if(exe&&exe!=='—')return tr(normalizeAppName(exe));
      return entry.type==='conflict'&&entry.result==='无冲突'?tr('未发现占用程序'):tr('未识别应用');
    },
    historyAppSub(entry){
      if(!entry)return '—';
      const exe=String(entry.exe??'').trim();
      if(exe&&exe!=='—')return exe;
      return entry.type==='conflict'&&entry.result==='无冲突'?tr('系统全局可用'):'—';
    },
    historyResultClass(entry){
      const result=String(entry?.result??'');
      if(result==='失败'||result==='检测失败'||result==='Failed'||result==='Check failed')return 'danger';
      if(result==='发现冲突'||result==='Conflict found'||result==='Conflicts found')return 'warn';
      if(result==='成功'||result==='无冲突'||result==='Succeeded'||result==='No conflict')return 'success';
      return 'muted';
    },
    historyDeltaText(delta){
      const value=Number(delta)||0;
      if(value===0)return tr('持平');
      return value>0?`↑ ${value}`:`↓ ${Math.abs(value)}`;
    },
    historyDeltaClass(delta){
      const value=Number(delta)||0;
      return value>0?'up':(value<0?'down':'flat');
    },
    historyDetailFallback(entry){
      if(!entry)return '—';
      if(entry.type==='release')return tr(entry.result==='成功'?'已释放该热键。':'释放未完成。');
      if(entry.type==='modify')return tr(entry.result==='成功'?'已修改热键。':'修改未完成。');
      if(entry.type==='conflict'){
        if(entry.result==='无冲突')return tr('该组合在系统全局可用。');
        if(entry.result==='发现冲突')return tr('该组合已被占用或已被 Windows 保留。');
        return tr('冲突检测未完成。');
      }
      return '—';
    },
    recordHistory(entry){
      if(!entry)return;
      const now=new Date();
      const keys=Array.isArray(entry.keys)
        ? entry.keys.map(part=>String(part)).filter(Boolean)
        : String(entry.keys??'').split('+').map(part=>part.trim()).filter(Boolean);
      const item={...entry,keys,createdAt:now.getTime(),time:formatHistoryTime(now)};
      item.id=entry.id||`history-${now.getTime()}-${Math.random().toString(36).slice(2,6)}`;
      this.history.unshift(item);
      if(this.history.length>HISTORY_LIMIT)this.history=this.history.slice(0,HISTORY_LIMIT);
      persistHistory(this.history,this.nativeMode?this.nativeBridge:null);
    },
    loadNativeHistory(){
      if(!this.nativeBridge||typeof this.nativeBridge.loadOperationHistory!=='function')return;
      try{
        this.nativeBridge.loadOperationHistory(raw=>{
          const items=parseHistoryJson(raw);
          this.history=items;
        });
      }catch(error){}
    },
    // Settings live in %LOCALAPPDATA%\HotKeyHub\HotKeyHub\settings.json so they
    // survive browser cache clearing; localStorage stays as the prototype fallback.
    loadNativeSettings(){
      if(!this.nativeBridge||typeof this.nativeBridge.loadSettings!=='function')return;
      try{
        this.nativeBridge.loadSettings(payload=>{
          if(!payload)return;
          const saved=payload&&typeof payload==='object'&&payload.settings&&typeof payload.settings==='object'
            ? payload.settings
            : (typeof payload==='string'?(()=>{try{return JSON.parse(payload)}catch(error){return null}})():payload);
          if(!saved||typeof saved!=='object')return;
          let changed=false;
          for(const key of Object.keys(DEFAULT_SETTINGS)){
            // startup is owned by the Run registry entry, not by this file.
            if(key==='startup')continue;
            if(typeof saved[key]==='boolean'&&this.settings[key]!==saved[key]){this.settings[key]=saved[key];changed=true}
          }
          if((saved.language==='zh'||saved.language==='en')&&this.language!==saved.language){
            this.language=saved.language;
            CURRENT_LANG=this.language;
            this.applyLanguage();
            changed=true;
          }
          if(changed){this.applySettings();this.persistSettings()}
        });
      }catch(error){}
    },
    syncStartupState(){
      if(!this.nativeBridge||typeof this.nativeBridge.startupState!=='function')return;
      try{
        this.nativeBridge.startupState(state=>{
          if(!state||state.ok===false)return;
          const enabled=Boolean(state.enabled);
          if(this.settings.startup!==enabled){this.settings.startup=enabled;this.persistSettings()}
        });
      }catch(error){}
    },
    loadAppInfo(){
      if(!this.nativeBridge||typeof this.nativeBridge.appInfo!=='function')return;
      try{
        this.nativeBridge.appInfo(info=>{
          if(!info||info.ok===false)return;
          this.appInfo={...this.appInfo,...info};
        });
      }catch(error){}
    },
    openHistoryDetail(entry){
      if(!entry)return;
      this.historyDetail=entry;
      this.historyDetailOpen=true;
    },
    copyHistoryDetailKeys(){
      const text=(this.historyDetail?.keys||[]).join(' + ');
      if(!text)return;
      try{navigator.clipboard?.writeText(text)}catch(error){}
      this.notify(CURRENT_LANG==='en'?`Copied ${text}`:`已复制 ${text}`,'success');
    },
    copySupportEmail(){
      const email='support@lumaforge.cn';
      const copied=()=>this.notify(tr('反馈邮箱已复制：')+email,'success');
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(email).then(copied).catch(()=>this.copySupportEmailFallback(email,copied));
      }else{
        this.copySupportEmailFallback(email,copied);
      }
    },
    copySupportEmailFallback(email,copied){
      const field=document.createElement('textarea');
      field.value=email;
      field.setAttribute('readonly','');
      field.style.position='fixed';
      field.style.left='-9999px';
      field.style.opacity='0';
      document.body.appendChild(field);
      field.select();
      let ok=false;
      try{ok=document.execCommand('copy')}catch(error){}
      field.remove();
      if(ok)copied();
      else this.notify(tr('复制失败，请手动复制：')+email,'warning');
    },
    locateHistoryDetail(){
      const detail=this.historyDetail;
      if(!detail)return;
      const app=String(detail.app??'').trim();
      this.search=app&&app!=='—'?app:(detail.keys||[]).join(' + ');
      this.historyDetailOpen=false;
      this.nav('list');
    },
    notify(msg,icon='info'){this.toastIcon=icon; this.toast=msg; clearTimeout(this._tt); this._tt=setTimeout(()=>this.toast='',2200)},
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
        error:state.error?trNative(state.error):''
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
      if(phase==='latest')this.notify(CURRENT_LANG==='en'?`You are on the latest version ${this.update.current}`:`当前已是最新版本 ${this.update.current}`,'success');
      if(phase==='error')this.notify(this.update.error||tr('检查更新失败'),'warning');
    },
    checkUpdate(silent){
      this.silentUpdateCheck=Boolean(silent);
      if(this.nativeMode){
        if(!this.updateChecker){this.notify(tr('本地服务尚未连接'),'warning');return}
        this.updateChecker.check();
        return;
      }
      this.update={...this.update,phase:'checking'};
      const trySource=urls=>urls.length?fetch(urls[0],{cache:'no-store'})
        .then(response=>{if(!response.ok)throw new Error(String(response.status));return response.json()})
        .catch(()=>trySource(urls.slice(1))):Promise.reject(new Error('no source'));
      trySource(UPDATE_MANIFEST_URLS)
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
      if(!url){this.notify(tr('暂无可用的安装包'));return}
      this.updateOpen=false;
      this.openExternal(url);
    },
    openExternal(url){
      if(!url)return;
      if(this.nativeMode&&this.updateChecker){this.updateChecker.openLink(url);return}
      window.open(url,'_blank','noopener');
    },
    refresh(silent){
      if(this.nativeMode){
        if(!this.nativeBridge)return;
        this.nativeBridge.scan(result=>{
          this.hotkeys=result.ok?(result.items||[]).map(item=>({...item,app:normalizeAppName(item.app)||normalizeAppName(item.exe)||'未知应用'})):[];
          this.selectedId=this.hotkeys[0]?.id||null;
          this.loadAppInfo();
          if(silent)return;
          const count=result.count||0;
          this.notify(result.ok?(CURRENT_LANG==='en'?`Scanned system hotkeys. ${count} occupied item${count===1?'':'s'} found.`:`已扫描系统热键，共发现 ${count} 个占用项`):tr('扫描未完成'),result.ok?'success':'warning');
        });
        return;
      }
      if(!silent){
        const count=this.hotkeys.length;
        this.notify(CURRENT_LANG==='en'?`Rescanned system hotkeys. ${count} occupied item${count===1?'':'s'} found.`:`已重新扫描系统热键，共发现 ${count} 个占用项`,'success');
      }
    },
    selectRow(id){this.selectedId=id},
    openModify(id){
      if(id)this.selectedId=id;
      const s=this.selected;
      if(!s)return;
      if(s.canRelease===false){this.notify(tr('当前热键仅确认占用，无法修改或释放'));return}
      if(this.settings.protectSystem&&isSystemHotkey(s)){this.notify(tr('该热键受系统保护'));return}
      this.modifyOpen=true;
    },
    openRelease(id){
      if(id)this.selectedId=id;
      const s=this.selected;
      if(!s)return;
      if(s.canRelease===false){this.notify(tr('当前热键仅确认占用，无法修改或释放'));return}
      if(this.settings.protectSystem&&isSystemHotkey(s)){this.notify(tr('该热键受系统保护'));return}
      if(this.settings.confirmDelete)this.releaseOpen=true;
      else this.releaseSelected();
    },
    openDetail(id){this.detailItem=null; if(id)this.selectedId=id; this.page='detail'},
    openConflictItem(){
      const item=this.conflictResult?.item;
      if(!item)return;
      if(item.holdType){
        // 按住型热键不注册到系统，扫描列表里没有对应条目；用它占用程序的资料拼出详情页。
        const owner=this.hotkeys.find(h=>h.id===item.ownerId)||this.hotkeys.find(h=>item.exe&&String(h.exe||'').toLowerCase()===String(item.exe).toLowerCase());
        const keys=String(this.conflictResult.hotkey||'').split('+').map(x=>x.trim()).filter(Boolean);
        this.detailItem={
          ...(owner||{}),
          id:owner?.id,
          keys:keys.length?keys:(owner?.keys||[]),
          app:item.app||owner?.app||'',
          exe:item.exe||owner?.exe||'',
          path:item.path||owner?.path||'',
          pid:item.pid||owner?.pid||'',
          company:item.company||owner?.company||'',
          desc:owner?.desc||'',
          window:owner?.window||'',
          version:owner?.version||'',
          type:'按住型热键',
          holdType:true,
          canRelease:false
        };
        if(owner)this.selectedId=owner.id;
        this.nav('detail');
        return;
      }
      const local=this.hotkeys.find(h=>h.id===item.id)||this.findHotkeyByShortcut({virtualKey:Number(item.virtualKey),modifiers:Number(item.modifiers)&15});
      if(local&&this.hotkeys.some(h=>h.id===local.id)){this.openDetail(local.id);return;}
      this.nav('list');
      this.notify(tr('该热键不在当前列表中，请先刷新热键列表'),'warning');
    },
    releaseSelected(){
      const s=this.selected;if(!s)return;
      if(s.canRelease===false){this.notify(tr('当前热键仅确认占用，无法释放'));return}
      if(this.settings.protectSystem&&isSystemHotkey(s)){this.notify(tr('该热键受系统保护'));return}
      const releasedText=()=>CURRENT_LANG==='en'?`Released ${s.keys.join(' + ')}`:`已释放 ${s.keys.join(' + ')}`;
      if(this.nativeMode){
        if(!this.nativeBridge){this.notify(tr('本地热键服务尚未连接'),'warning');return}
        const historyEntry={type:'release',typeName:'释放热键',keys:[...s.keys],app:s.app,exe:s.exe,iconSource:s.iconSource};
        this.nativeBridge.release(s.pidValue||0,s.tidValue||0,s.hotkeyIdValue||0,s.backend||'hotkeyhub',result=>{
          if(!result.ok){
            const error=this.nativeMessage(result.error)||tr('释放热键失败');
            this.recordHistory({...historyEntry,result:'失败',detail:result.error||'释放热键失败'});
            this.notify(error,'warning');
            return;
          }
          this.recordHistory({...historyEntry,result:'成功',detail:'已释放该热键。'});
          this.hotkeys=this.hotkeys.filter(h=>h.id!==s.id);
          this.selectedId=this.hotkeys[0]?.id||null;
          this.releaseOpen=false;
          this.notify(releasedText(),'success');
        });
        return;
      }
      this.recordHistory({type:'release',typeName:'释放热键',keys:[...s.keys],app:s.app,exe:s.exe,iconSource:s.iconSource,result:'成功',detail:'已释放该热键。'});
      this.hotkeys=this.hotkeys.filter(h=>h.id!==s.id); this.selectedId=this.hotkeys[0]?.id||null; this.releaseOpen=false; this.notify(releasedText(),'success');
    },
    saveModify(newValue,mode){
      const s=this.selected;if(!s)return;
      if(this.nativeMode){
        this.modifyOpen=false;
        this.notify(tr('通用修改需要对应的应用适配器，当前版本暂未启用'));
        return;
      }
      const keys=newValue.split('+').map(x=>x.trim()).filter(Boolean);
      if(keys.length){s.keys=keys}
      this.recordHistory({type:'modify',typeName:'修改热键',keys:[...s.keys],app:s.app,exe:s.exe,iconSource:s.iconSource,result:'成功',detail:'已保存修改（交互原型模拟）。'});
      this.modifyOpen=false;this.notify(tr('已保存修改（交互原型模拟）'),'success');
    },
    clearConflictTimers(){
      clearTimeout(this.conflictTimeout); this.conflictTimeout=null;
      clearTimeout(this.conflictProgressTimer); this.conflictProgressTimer=null;
      this.conflictProgressing=false;
    },
    invalidateConflictCheck(){
      this.clearConflictTimers();
      this.conflictRequestId++;
      this.conflictChecking=false;
    },
    onConflictInputChanged(){
      this.invalidateConflictCheck();
      this.conflictState='idle';
      this.conflictResult=null;
    },
    onSearchInput(){
      this.searchShortcut='';
    },
    toggleShortcutKeyboard(target){
      if(this.shortcutKeyboardOpen&&this.shortcutKeyboardTarget===target){
        this.shortcutKeyboardOpen=false;
        return;
      }
      this.shortcutKeyboardTarget=target;
      this.shortcutKeyboardOpen=true;
    },
    shortcutKeyboardValue(){
      return this.shortcutKeyboardTarget==='search'?this.searchShortcut:this.conflictInput;
    },
    isShortcutKeySelected(value){
      const target=String(value??'').toLowerCase();
      return String(this.shortcutKeyboardValue()??'').split('+').some(part=>part.trim().toLowerCase()===target);
    },
    composeShortcutValue(current,value,isModifier=false){
      const modifierOrder=['ctrl','alt','shift','win'];
      const modifierRank=part=>{
        const key=String(part??'').trim().toLowerCase();
        if(['右 alt','右alt','rightalt','ralt','altright'].includes(key))return modifierOrder.indexOf('alt')+0.5;
        return modifierOrder.indexOf(key);
      };
      const parts=String(current??'').split('+').map(part=>part.trim()).filter(Boolean);
      const isModifierPart=part=>modifierRank(part)>=0;
      let nextParts=parts.slice();
      if(isModifier){
        const normalized=String(value).toLowerCase();
        const wasSelected=parts.some(part=>part.toLowerCase()===normalized);
        nextParts=parts.filter(part=>!isModifierPart(part)||part.toLowerCase()!==normalized);
        if(!wasSelected)nextParts.push(value);
      }else{
        nextParts=parts.filter(isModifierPart);
        nextParts.push(value);
      }
      const modifiers=nextParts.filter(isModifierPart).sort((left,right)=>modifierRank(left)-modifierRank(right));
      const primary=nextParts.find(part=>!isModifierPart(part));
      return [...new Set(modifiers),...(primary?[primary]:[])].join(' + ');
    },
    pressShortcutKey(value,isModifier=false){
      const next=this.composeShortcutValue(this.shortcutKeyboardValue(),value,isModifier);
      if(this.shortcutKeyboardTarget==='search'){
        this.searchShortcut=next;
        this.search=next;
      }else{
        this.conflictInput=next;
        this.onConflictInputChanged();
      }
      this.shortcutKeyboardOpen=true;
    },
    clearShortcutInput(){
      if(this.shortcutKeyboardTarget==='search'){
        this.searchShortcut='';
        this.search='';
      }else{
        this.conflictInput='';
        this.onConflictInputChanged();
      }
      this.shortcutKeyboardOpen=true;
    },
    resetConflictInput(){
      this.conflictInput='';
      this.onConflictInputChanged();
    },
    captureConflictKey(event){
      if(!event||event.target!==event.currentTarget||event.key==='Tab')return;
      if(event.repeat||event.key==='Unidentified')return;
      // Windows 会把右 Alt（AltGr）同时报告成 Ctrl + Alt，直接按修饰键逻辑
      // 捕获会变成“Ctrl + Alt”，和实际的“右 Alt”对不上；这里按 code 单独识别。
      if(event.code==='AltRight'||event.key==='AltGraph'){
        event.preventDefault();
        const held=[];
        if(event.shiftKey)held.push('Shift');
        if(event.metaKey)held.push('Win');
        held.push(tr('右 Alt'));
        this.conflictInput=[...new Set(held)].join(' + ');
        this.onConflictInputChanged();
        return;
      }
      // 只按修饰键（Ctrl / Alt / Shift / Win）时也把组合写进输入框，
      // 这样 Ctrl + Win 这类以修饰键结尾的热键可以直接按出来。
      if(['Control','Shift','Alt','Meta','OS'].includes(event.key)){
        event.preventDefault();
        const held=[];
        if(event.ctrlKey||event.key==='Control')held.push('Ctrl');
        if(event.altKey||event.key==='Alt')held.push('Alt');
        if(event.shiftKey||event.key==='Shift')held.push('Shift');
        if(event.metaKey||event.key==='Meta'||event.key==='OS')held.push('Win');
        this.conflictInput=[...new Set(held)].join(' + ');
        this.onConflictInputChanged();
        return;
      }
      const labels={' ':'Space','Spacebar':'Space','Escape':'Esc','ArrowLeft':'Left','ArrowRight':'Right','ArrowUp':'Up','ArrowDown':'Down','Backspace':'Backspace','Delete':'Delete','Insert':'Insert','Home':'Home','End':'End','PageUp':'Page Up','PageDown':'Page Down','Enter':'Enter','CapsLock':'Caps','NumLock':'Num Lock','PrintScreen':'Print Screen','ScrollLock':'Scroll Lock','Pause':'Pause','ContextMenu':'Menu'};
      let key=labels[event.key]||event.key;
      if(!key)return;
      if(key.length===1)key=key.toUpperCase();
      event.preventDefault();
      const parts=[];
      if(event.ctrlKey)parts.push('Ctrl');
      if(event.altKey)parts.push('Alt');
      if(event.shiftKey)parts.push('Shift');
      if(event.metaKey)parts.push('Win');
      parts.push(key);
      this.conflictInput=parts.join(' + ');
      this.onConflictInputChanged();
      this.shortcutKeyboardOpen=false;
    },
    validateConflictInput(raw){
      const parts=String(raw??'').split('+').map(part=>part.trim()).filter(Boolean);
      if(!parts.length){
        this.conflictResult={available:false,hotkey:raw,error:tr('请先输入或按下一个快捷键组合')};
        return false;
      }
      if(this.nativeMode&&!parseNativeShortcut(raw)){
        this.conflictResult={available:false,hotkey:raw,error:tr('无法识别这个组合，请重新按下快捷键')};
        return false;
      }
      if(this.nativeMode&&!this.nativeBridge){
        this.conflictResult={available:false,hotkey:raw,error:tr('本地热键服务尚未连接')};
        return false;
      }
      return true;
    },
    startConflictProgress(){
      this.conflictProgressing=true;
      clearTimeout(this.conflictProgressTimer);
      this.conflictProgressTimer=setTimeout(()=>{this.conflictProgressing=false;this.conflictProgressTimer=null;},1300);
    },
    startConflictDetection(){
      if(this.conflictRunning)return;
      const raw=String(this.conflictInput??'').replace(/\s+/g,' ').trim();
      if(!this.validateConflictInput(raw)){this.conflictState='idle';return;}
      this.invalidateConflictCheck();
      this.conflictState='checking';
      this.conflictResult=null;
      this.startConflictProgress();
      this.detectConflict();
    },
    redetectConflict(){
      if(this.conflictState==='idle'||this.conflictRunning)return;
      this.clearConflictTimers();
      this.conflictState='checking';
      this.conflictResult=null;
      this.startConflictProgress();
      this.detectConflict();
    },
    findHotkeyByShortcut(shortcut){
      if(!shortcut)return null;
      return this.hotkeys.find(h=>Number(h.virtualKey)===shortcut.virtualKey&&(Number(h.modifiers)&15)===shortcut.modifiers)||null;
    },
    // 探测只能确认组合键被占用，占用者需要从系统热键列表里按组合键反查。
    resolveConflictOwner(shortcut,done){
      if(!this.nativeBridge||typeof this.nativeBridge.scan!=='function'){done(null);return;}
      let settled=false;
      const finish=item=>{if(settled)return;settled=true;done(item)};
      const timer=setTimeout(()=>finish(null),4000);
      try{
        this.nativeBridge.scan(result=>{
          clearTimeout(timer);
          if(!result?.ok||!Array.isArray(result.items)){finish(null);return;}
          const hit=result.items.find(item=>Number(item.virtualKey)===shortcut.virtualKey&&(Number(item.modifiers)&15)===shortcut.modifiers);
          if(!hit){finish(null);return;}
          const owner={...hit,app:normalizeAppName(hit.app)||normalizeAppName(hit.exe)||'未知应用'};
          const index=this.hotkeys.findIndex(h=>h.id===owner.id);
          if(index>=0)this.hotkeys.splice(index,1,owner);
          else if(owner.ownerKnown!==false)this.hotkeys.push(owner);
          finish(owner);
        });
      }catch(error){clearTimeout(timer);finish(null);}
    },
    detectConflict(){
      if(this.conflictChecking)return;
      const raw=String(this.conflictInput??'').replace(/\s+/g,' ').trim();
      if(!this.validateConflictInput(raw)){
        this.conflictState='idle';
        return;
      }
      const shortcut=this.nativeMode?parseNativeShortcut(raw):null;
      const requestId=++this.conflictRequestId;
      this.conflictChecking=true;
      if(this.nativeMode){
        this.conflictTimeout=setTimeout(()=>this.finishConflictCheck(requestId,raw,shortcut,{ok:false,error:'检测超时'}),CONFLICT_CHECK_TIMEOUT_MS);
        try{
          this.nativeBridge.checkConflict(shortcut.modifiers,shortcut.virtualKey,result=>{
            // 按住型热键（微信“按住 右 Alt 发语音消息”“按住 Ctrl + Win 语音输入”等）
            // 由软件自己监听键盘，不注册到系统；无论系统探测结果如何，只要匹配规则且占用程序在运行就判占用。
            const hold=matchKnownHoldHotkey(shortcut,this.hotkeys);
            if(hold){
              const localized={...hold,desc:tr(hold.desc),hotkey:tr(hold.hotkey)};
              this.finishConflictCheck(requestId,raw,shortcut,{ok:true,available:false,item:localized});return;
            }
            if(!result?.ok||result.available!==false){
              this.finishConflictCheck(requestId,raw,shortcut,result);return;
            }
            const local=this.findHotkeyByShortcut(shortcut);
            if(local){this.finishConflictCheck(requestId,raw,shortcut,{...result,item:local});return;}
            this.resolveConflictOwner(shortcut,owner=>this.finishConflictCheck(requestId,raw,shortcut,owner?{...result,item:owner}:result));
          });
        }catch(error){
          this.finishConflictCheck(requestId,raw,shortcut,{ok:false,error:'冲突检测失败'});
        }
        return;
      }
      const normalized=normalizeHotkey(raw);
      const found=this.hotkeys.find(h=>hotkeySearchValue(h)===normalized);
      this.finishConflictCheck(requestId,raw,null,{ok:true,available:!found,item:found});
    },
    finishConflictCheck(requestId,raw,shortcut,result){
      if(requestId!==this.conflictRequestId||!this.conflictChecking)return;
      clearTimeout(this.conflictTimeout); this.conflictTimeout=null;
      this.conflictChecking=false;
      this.conflictState='done';
      if(!result||!result.ok||typeof result.available!=='boolean'){
        const canonicalError=result?.error||'冲突检测失败';
        this.conflictResult={available:false,hotkey:raw,error:this.nativeMessage(canonicalError)};
        this.recordHistory({type:'conflict',typeName:'冲突检测',keys:raw.split('+').map(x=>x.trim()).filter(Boolean),app:'—',exe:'—',result:'检测失败',detail:canonicalError});
        return;
      }
      const found=result.item||(this.nativeMode?this.findHotkeyByShortcut(shortcut):null);
      // The user-mode probe can prove a shortcut is taken without naming the
      // owner; keep a placeholder so the occupied result card still renders.
      const unknownOwner=!result.available&&!found
        ? {ownerKnown:false,app:'',exe:'',path:'',pid:'未知 / 未知',keys:raw.split('+').map(x=>x.trim()).filter(Boolean),hotkey:raw}
        : null;
      const occupiedDetail='该组合已被占用或已被 Windows 保留。';
      this.conflictResult=result.available
        ? {available:true,hotkey:raw}
        : {available:false,hotkey:raw,item:found||unknownOwner,error:result.error?this.nativeMessage(result.error):tr(occupiedDetail)};
      const detail=result.available
        ? '该组合在系统全局可用。'
        : (result.error||occupiedDetail);
      this.recordHistory({
        type:'conflict',
        typeName:'冲突检测',
        keys:raw.split('+').map(x=>x.trim()).filter(Boolean),
        app:result.available?'—':(found?.app||'未识别应用'),
        exe:result.available?'—':(found?.exe||'—'),
        iconSource:found?.iconSource,
        result:result.available?'无冲突':'发现冲突',
        detail
      });
    },
    copyConflictHotkey(){
      const text=this.conflictResult?.hotkey;
      if(!text)return;
      const done=ok=>this.notify(ok?(CURRENT_LANG==='en'?`Copied ${text}`:`已复制 ${text}`):tr('复制失败'),ok?'success':'warning');
      if(navigator.clipboard?.writeText){
        navigator.clipboard.writeText(text).then(()=>done(true)).catch(()=>done(this.copyTextFallback(text)));
        return;
      }
      done(this.copyTextFallback(text));
    },
    copyTextFallback(text){
      try{
        const area=document.createElement('textarea');
        area.value=text;
        area.setAttribute('readonly','');
        area.style.position='fixed';
        area.style.opacity='0';
        document.body.appendChild(area);
        area.select();
        const copied=document.execCommand('copy');
        area.remove();
        return copied;
      }catch(error){return false}
    },
    demoOpenFolderMessage(target){
      const name=target?.exe||tr('程序');
      return CURRENT_LANG==='en'?`Prototype demo: opening the folder for ${name}`:`原型演示：将打开 ${name} 所在目录`;
    },
    hasOpenablePath(item){
      const path=String(item?.path??'').trim();
      if(!path||path.includes('暂无法识别')||path.includes('Unable to identify'))return false;
      // 原生模式下拒绝对不存在的路径发起打开请求，按钮直接置灰。
      if(this.nativeMode&&!path.includes('\\'))return false;
      return true;
    },
    openHotkeyFolder(item){
      const target=item||this.selected;
      if(!target)return;
      if(!this.hasOpenablePath(target)){this.notify(tr('该热键未提供程序路径'),'info');return}
      if(this.selectedId!==target.id)this.selectedId=target.id;
      const path=String(target.path).trim();
      if(this.nativeMode){
        if(!this.nativeBridge){this.notify(tr('本地热键服务尚未连接'),'warning');return}
        this.nativeBridge.openLocation(path,result=>{
          if(!result.ok)this.notify(this.nativeMessage(result.error)||tr('无法打开程序位置'),'warning');
        });
        return;
      }
      this.notify(this.demoOpenFolderMessage(target));
    },
    copyPath(){
      const s=this.selected;
      if(!s)return;
      if(!this.hasOpenablePath(s)){this.notify(tr('当前没有可用的程序路径'),'info');return}
      navigator.clipboard?.writeText(s.path);
      this.notify(tr('已复制程序路径'),'success');
    },
    openLocation(){
      if(!this.selected)return;
      if(!this.hasOpenablePath(this.selected)){this.notify(tr('当前热键未提供程序路径'),'info');return}
      if(this.nativeMode){
        if(!this.nativeBridge){this.notify(tr('本地热键服务尚未连接'),'warning');return}
        this.nativeBridge.openLocation(this.selected.path,result=>{
          if(!result.ok)this.notify(this.nativeMessage(result.error)||tr('无法打开程序位置'),'warning');
        });
        return;
      }
      this.notify(this.demoOpenFolderMessage(this.selected));
    },
    resultClass(r){return r==='失败'?'danger-text':r==='发现冲突'?'warn-text':'success-text'}
  }
}

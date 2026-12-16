// 开发辅助：通过 WebView2 的 CDP 端口（--devtools）执行 JS 或截图
// 用法：
//   node cdp.js shot out.png
//   node cdp.js eval "document.querySelector('[data-action=install]').click()"
const fs = require('fs');
const port = process.env.CDP_PORT || 9333;

async function getPage() {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = list.find(t => t.type === 'page' && t.url.includes('hotkeyhub.local'));
  if (!page) throw new Error('找不到安装器页面，请确认宿主以 --devtools 启动');
  return page;
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.onopen = () => resolve(ws);
    ws.onerror = e => reject(new Error('WebSocket 连接失败'));
  });
}

function rpc(ws, id, method, params) {
  return new Promise((resolve, reject) => {
    const onMessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== id) return;
      ws.removeEventListener('message', onMessage);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    };
    ws.addEventListener('message', onMessage);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

(async () => {
  const [cmd, arg] = process.argv.slice(2);
  const page = await getPage();
  const ws = await connect(page.webSocketDebuggerUrl);
  let id = 0;
  if (cmd === 'eval') {
    const r = await rpc(ws, ++id, 'Runtime.evaluate', { expression: arg, awaitPromise: true, returnByValue: true });
    console.log(JSON.stringify(r.result && r.result.value !== undefined ? r.result.value : r, null, 2));
  } else if (cmd === 'shot') {
    const r = await rpc(ws, ++id, 'Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(arg, Buffer.from(r.data, 'base64'));
    console.log(arg);
  } else if (cmd === 'size') {
    const r = await rpc(ws, ++id, 'Runtime.evaluate', { expression: 'JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,scrollH:document.documentElement.scrollHeight})', returnByValue: true });
    console.log(r.result.value);
  } else if (cmd === 'emu') {
    const w = Number(process.argv[3]), h = Number(process.argv[4]);
    await rpc(ws, ++id, 'Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    console.log(`emulated ${w}x${h}`);
  } else {
    console.log('用法: node cdp.js shot <png> | eval <js> | size | emu <w> <h>');
  }
  ws.close();
})().catch(err => { console.error(err.message); process.exit(1); });

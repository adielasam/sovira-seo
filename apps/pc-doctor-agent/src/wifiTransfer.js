const http = require('http')
const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const QRCode = require('qrcode')

let server = null
let activeState = {
  running: false,
  ip: null,
  port: null,
  pin: null,
  url: null,
  qrDataUrl: null,
  saveDir: path.join(os.homedir(), 'Downloads', 'Sovira-Transfer'),
  sharedFiles: [],
  receivedFiles: [],
}

function getLocalLanIp() {
  const nets = os.networkInterfaces()
  for (const list of Object.values(nets)) {
    for (const iface of list || []) {
      if (!iface.internal && iface.family === 'IPv4' && !iface.address.startsWith('169.254.')) {
        return iface.address
      }
    }
  }
  return '127.0.0.1'
}

function generatePin() {
  return String(crypto.randomInt(100000, 999999))
}

function renderMobileTransferHtml(pin, hostname) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
<title>Sovira Wi-Fi Transfer — ${hostname}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #070b14; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 18px; }
  .wrap { max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 20px; padding: 18px; }
  h1 { font-size: 20px; font-weight: 900; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .08em; color: #94a3b8; margin-bottom: 10px; }
  .muted { font-size: 12px; color: #94a3b8; }
  .pin-input { width: 100%; background: #020617; border: 2px solid #334155; border-radius: 14px; padding: 14px; color: #67e8f9; font-size: 24px; font-weight: 900; text-align: center; letter-spacing: .25em; margin: 10px 0; }
  .drop { border: 2px dashed #3b82f6; border-radius: 18px; padding: 26px 14px; text-align: center; background: rgba(37,99,235,.08); cursor: pointer; }
  .btn { width: 100%; border: none; border-radius: 14px; padding: 15px; font-size: 15px; font-weight: 800; color: #fff; background: #2563eb; cursor: pointer; }
  .btn-green { background: #059669; }
  .bar-wrap { height: 10px; border-radius: 999px; background: #1e293b; overflow: hidden; margin-top: 10px; }
  .bar { height: 100%; width: 0%; background: linear-gradient(90deg, #2563eb, #10b981); transition: width .15s; }
  .file-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px; border-radius: 12px; background: #020617; border: 1px solid #1e293b; margin-top: 8px; font-size: 13px; }
  .dl-btn { background: #1e293b; color: #67e8f9; text-decoration: none; font-weight: 700; padding: 7px 12px; border-radius: 10px; font-size: 12px; flex-shrink: 0; }
  .hidden { display: none; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>Sovira Wi-Fi File Transfer</h1>
    <p class="muted">Connected over local Wi-Fi to <strong>${hostname}</strong> • Works 100% offline • 20× faster than Bluetooth</p>
  </div>

  <div id="pinCard" class="card">
    <h2>Enter 6-Digit Pairing PIN</h2>
    <p class="muted">Enter the PIN displayed in Sovira PC Doctor on your Windows PC.</p>
    <input id="pinInput" class="pin-input" maxlength="6" inputmode="numeric" placeholder="000000" />
    <button id="unlockBtn" class="btn">Connect to PC</button>
    <p id="pinErr" class="muted" style="color:#fda4af;margin-top:8px;"></p>
  </div>

  <div id="transferApp" class="hidden" style="display:flex;flex-direction:column;gap:16px;">
    <div class="card">
      <h2>Send Files: Phone → PC</h2>
      <label class="drop" for="filePicker">
        <div style="font-size:15px;font-weight:800;color:#fff;">Tap to Pick Photos, Videos or Docs</div>
        <div class="muted" style="margin-top:4px;">Supports chunked upload with automatic resume</div>
        <input id="filePicker" type="file" multiple style="display:none;" />
      </label>
      <div id="uploadStatus" class="muted" style="margin-top:10px;"></div>
      <div class="bar-wrap"><div id="uploadBar" class="bar"></div></div>
    </div>

    <div class="card">
      <h2>Download Files: PC → Phone</h2>
      <div id="pcFilesList" class="muted">Loading shared PC files...</div>
    </div>
  </div>
</div>
<script>
const EXPECTED_HINT = ${JSON.stringify(String(pin).length)};
let activePin = new URLSearchParams(location.search).get('pin') || '';
const pinCard = document.getElementById('pinCard');
const transferApp = document.getElementById('transferApp');
const pinInput = document.getElementById('pinInput');
const pinErr = document.getElementById('pinErr');

async function verifyPin(code) {
  const res = await fetch('/api/files?pin=' + encodeURIComponent(code));
  if (!res.ok) {
    pinErr.textContent = 'Incorrect PIN. Check the PIN shown on your PC.';
    return false;
  }
  activePin = code;
  pinCard.classList.add('hidden');
  transferApp.classList.remove('hidden');
  const data = await res.json();
  renderPcFiles(data.sharedFiles || []);
  return true;
}

function renderPcFiles(files) {
  const box = document.getElementById('pcFilesList');
  if (!files.length) {
    box.innerHTML = '<p class="muted">No files shared from PC yet. Add files in Sovira PC Doctor on Windows.</p>';
    return;
  }
  box.innerHTML = files.map((f, idx) =>
    '<div class="file-row"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
    f.name + ' <small style="color:#64748b;">(' + f.sizeMb + ' MB)</small></span>' +
    '<a class="dl-btn" href="/api/download/' + idx + '?pin=' + encodeURIComponent(activePin) + '" download>Download</a></div>'
  ).join('');
}

document.getElementById('unlockBtn').addEventListener('click', () => verifyPin(pinInput.value.trim()));
if (activePin.length === EXPECTED_HINT) {
  pinInput.value = activePin;
  verifyPin(activePin);
}

// Chunked resumable upload (2 MB chunks)
document.getElementById('filePicker').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  const statusEl = document.getElementById('uploadStatus');
  const barEl = document.getElementById('uploadBar');
  const CHUNK = 2 * 1024 * 1024;

  for (const file of files) {
    const startTs = Date.now();
    // Query existing offset for resume support
    const offRes = await fetch('/api/upload-offset?pin=' + encodeURIComponent(activePin) + '&name=' + encodeURIComponent(file.name));
    let offset = offRes.ok ? ((await offRes.json()).offset || 0) : 0;
    if (offset >= file.size) offset = 0;

    while (offset < file.size) {
      const end = Math.min(file.size, offset + CHUNK);
      const slice = file.slice(offset, end);
      const res = await fetch('/api/upload-chunk?pin=' + encodeURIComponent(activePin) + '&name=' + encodeURIComponent(file.name) + '&offset=' + offset + '&total=' + file.size, {
        method: 'POST',
        body: slice
      });
      if (!res.ok) {
        statusEl.textContent = 'Upload interrupted — tap again to resume from ' + Math.round((offset / file.size) * 100) + '%';
        return;
      }
      offset = end;
      const pct = Math.round((offset / file.size) * 100);
      const sec = Math.max(0.2, (Date.now() - startTs) / 1000);
      const mbps = ((offset / (1024 * 1024)) / sec).toFixed(1);
      barEl.style.width = pct + '%';
      statusEl.textContent = 'Sending ' + file.name + ' — ' + pct + '% (' + mbps + ' MB/s)';
    }
    statusEl.textContent = 'Saved ' + file.name + ' to PC Downloads\\\\Sovira-Transfer!';
  }
});
</script>
</body>
</html>`
}

function startWifiTransferServer(onUpdate) {
  return new Promise((resolve, reject) => {
    if (server && activeState.running) {
      return resolve(getWifiTransferState())
    }

    if (!fs.existsSync(activeState.saveDir)) {
      fs.mkdirSync(activeState.saveDir, { recursive: true })
    }

    const pin = generatePin()
    const ip = getLocalLanIp()
    const hostname = os.hostname()

    server = http.createServer((req, res) => {
      const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
      const reqPin = parsed.searchParams.get('pin') || ''

      if (parsed.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        return res.end(renderMobileTransferHtml(pin, hostname))
      }

      if (reqPin !== activeState.pin) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ error: 'Invalid pairing PIN' }))
      }

      if (parsed.pathname === '/api/files' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ sharedFiles: activeState.sharedFiles }))
      }

      if (parsed.pathname === '/api/upload-offset' && req.method === 'GET') {
        const safeName = path.basename(parsed.searchParams.get('name') || 'file.bin')
        const target = path.join(activeState.saveDir, safeName)
        const offset = fs.existsSync(target) ? fs.statSync(target).size : 0
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ offset }))
      }

      if (parsed.pathname === '/api/upload-chunk' && req.method === 'POST') {
        const safeName = path.basename(parsed.searchParams.get('name') || `file-${Date.now()}.bin`)
        const offset = Number(parsed.searchParams.get('offset') || 0)
        const total = Number(parsed.searchParams.get('total') || 0)
        const target = path.join(activeState.saveDir, safeName)

        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          try {
            const buf = Buffer.concat(chunks)
            if (offset === 0) {
              fs.writeFileSync(target, buf)
            } else {
              fs.appendFileSync(target, buf)
            }
            const currentSize = fs.statSync(target).size
            if (total > 0 && currentSize >= total) {
              activeState.receivedFiles = [
                {
                  name: safeName,
                  path: target,
                  sizeMb: Number((currentSize / (1024 * 1024)).toFixed(2)),
                  receivedAt: new Date().toISOString(),
                },
                ...activeState.receivedFiles.filter((f) => f.name !== safeName),
              ].slice(0, 25)
              if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
            }
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: true, written: currentSize }))
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: err.message }))
          }
        })
        return
      }

      // Download PC -> Phone with HTTP Range resume support
      if (parsed.pathname.startsWith('/api/download/') && req.method === 'GET') {
        const idx = Number(parsed.pathname.replace('/api/download/', ''))
        const fileItem = activeState.sharedFiles[idx]
        if (!fileItem || !fs.existsSync(fileItem.path)) {
          res.writeHead(404)
          return res.end('File not found')
        }
        const stat = fs.statSync(fileItem.path)
        const range = req.headers.range
        if (range) {
          const [startStr, endStr] = range.replace(/bytes=/, '').split('-')
          const start = parseInt(startStr, 10)
          const end = endStr ? parseInt(endStr, 10) : stat.size - 1
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Disposition': `attachment; filename="${encodeURIComponent(fileItem.name)}"`,
            'Content-Type': 'application/octet-stream',
          })
          return fs.createReadStream(fileItem.path, { start, end }).pipe(res)
        }
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(fileItem.name)}"`,
          'Content-Type': 'application/octet-stream',
        })
        return fs.createReadStream(fileItem.path).pipe(res)
      }

      res.writeHead(404)
      res.end('Not found')
    })

    server.on('error', reject)
    server.listen(0, '0.0.0.0', async () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 47890
      const url = `http://${ip}:${port}/?pin=${pin}`
      let qrDataUrl = null
      try {
        // 100% offline local QR generation — zero internet required!
        qrDataUrl = await QRCode.toDataURL(url, {
          width: 180,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' },
        })
      } catch {
        qrDataUrl = null
      }
      activeState = {
        ...activeState,
        running: true,
        ip,
        port,
        pin,
        url,
        qrDataUrl,
      }
      if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
      resolve(getWifiTransferState())
    })
  })
}

function stopWifiTransferServer(onUpdate) {
  if (server) {
    try {
      server.close()
    } catch {
      // ignore
    }
    server = null
  }
  activeState = {
    ...activeState,
    running: false,
    port: null,
    pin: null,
    url: null,
    qrDataUrl: null,
  }
  if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
  return getWifiTransferState()
}

function addSharedPcFiles(filePaths = [], onUpdate) {
  for (const fp of filePaths) {
    if (!fp || !fs.existsSync(fp)) continue
    try {
      const st = fs.statSync(fp)
      if (!st.isFile()) continue
      const item = {
        name: path.basename(fp),
        path: fp,
        sizeMb: Number((st.size / (1024 * 1024)).toFixed(2)),
      }
      activeState.sharedFiles = [
        item,
        ...activeState.sharedFiles.filter((f) => f.path !== fp),
      ].slice(0, 30)
    } catch {
      // ignore
    }
  }
  if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
  return getWifiTransferState()
}

function getWifiTransferState() {
  return { ...activeState }
}

module.exports = {
  startWifiTransferServer,
  stopWifiTransferServer,
  addSharedPcFiles,
  getWifiTransferState,
}

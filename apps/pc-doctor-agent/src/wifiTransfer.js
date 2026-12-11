const http = require('http')
const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')
const QRCode = require('qrcode')

const PREFERRED_PORTS = [47890, 47891, 47892, 47893, 47894, 47895]
const VIRTUAL_ADAPTER_REGEX = /wintun|wireguard|tailscale|zerotier|vethernet|vmware|virtualbox|vbox|wsl|docker|loopback|nordlynx|openvpn|tap-windows/i

let server = null
let activeState = {
  running: false,
  ip: null,
  port: null,
  pin: null,
  url: null,
  qrDataUrl: null,
  interfaces: [],
  connectedDevices: [],
  saveDir: path.join(os.homedir(), 'Downloads', 'Sovira-Transfer'),
  sharedFiles: [],
  receivedFiles: [],
  firewallHint: null,
}

function listAvailableLanInterfaces() {
  const nets = os.networkInterfaces()
  const candidates = []

  for (const [name, list] of Object.entries(nets)) {
    if (VIRTUAL_ADAPTER_REGEX.test(name)) continue
    for (const iface of list || []) {
      if (iface.internal || iface.family !== 'IPv4') continue
      if (iface.address.startsWith('169.254.')) continue

      let priority = 50
      let label = name
      if (/wi-?fi|wlan|wireless/i.test(name)) {
        priority = 10
        label = `Wi-Fi (${iface.address})`
      } else if (iface.address.startsWith('192.168.137.')) {
        priority = 20
        label = `PC Mobile Hotspot (${iface.address})`
      } else if (/ethernet/i.test(name)) {
        priority = 30
        label = `Ethernet (${iface.address})`
      } else {
        label = `${name} (${iface.address})`
      }

      candidates.push({ name, address: iface.address, label, priority })
    }
  }

  candidates.sort((a, b) => a.priority - b.priority)
  if (candidates.length === 0) {
    candidates.push({ name: 'Localhost', address: '127.0.0.1', label: 'Localhost (127.0.0.1)', priority: 99 })
  }
  return candidates
}

function generatePin() {
  return String(crypto.randomInt(100000, 999999))
}

function detectDeviceLabel(userAgent = '') {
  const ua = String(userAgent)
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) {
    const model = ua.match(/Android [^;]+;\s*([^)]+)\)/i)
    return model && model[1] ? `Android (${model[1].split('Build')[0].trim()})` : 'Android Phone'
  }
  if (/Windows/i.test(ua)) return 'Windows Browser'
  if (/Macintosh/i.test(ua)) return 'Mac Browser'
  return 'Mobile Device'
}

async function generateOfflineQr(url) {
  try {
    return await QRCode.toDataURL(url, {
      width: 196,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
  } catch {
    return null
  }
}

function renderMobileTransferHtml(hostname) {
  const safeHost = String(hostname || 'Windows PC').replace(/[<>]/g, '')
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
<title>Sovira Wi-Fi Transfer — ${safeHost}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #070b14; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 18px; }
  .wrap { max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 20px; padding: 18px; }
  h1 { font-size: 20px; font-weight: 900; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #94a3b8; margin-bottom: 10px; }
  .muted { font-size: 13px; color: #94a3b8; line-height: 1.45; }
  .pill-ok { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: rgba(16,185,129,.16); border: 1px solid rgba(16,185,129,.4); color: #34d399; font-size: 12px; font-weight: 800; margin-top: 10px; }
  .pin-input { width: 100%; background: #020617; border: 2px solid #334155; border-radius: 14px; padding: 14px; color: #67e8f9; font-size: 26px; font-weight: 900; text-align: center; letter-spacing: .25em; margin: 12px 0; outline: none; }
  .pin-input:focus { border-color: #3b82f6; }
  .drop { display: block; border: 2px dashed #3b82f6; border-radius: 18px; padding: 26px 14px; text-align: center; background: rgba(37,99,235,.08); cursor: pointer; }
  .btn { width: 100%; border: none; border-radius: 14px; padding: 15px; font-size: 15px; font-weight: 800; color: #fff; background: #2563eb; cursor: pointer; }
  .btn:active { transform: scale(.98); }
  .bar-wrap { height: 10px; border-radius: 999px; background: #1e293b; overflow: hidden; margin-top: 10px; }
  .bar { height: 100%; width: 0%; background: linear-gradient(90deg, #2563eb, #10b981); transition: width .15s; }
  .file-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 12px; border-radius: 12px; background: #020617; border: 1px solid #1e293b; margin-top: 8px; font-size: 13px; }
  .dl-btn { background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 800; padding: 8px 14px; border-radius: 10px; font-size: 12px; flex-shrink: 0; }
  .transfer-stack { display: flex; flex-direction: column; gap: 16px; }
  .hidden { display: none !important; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>Sovira Wi-Fi File Transfer</h1>
    <p class="muted" style="margin-top:4px;">Direct offline local transfer with <strong>${safeHost}</strong> • Zero mobile data used</p>
    <div id="pairedPill" class="pill-ok hidden">● Paired &amp; Connected to ${safeHost}</div>
  </div>

  <div id="pinCard" class="card">
    <h2>Enter 6-Digit Pairing PIN</h2>
    <p class="muted">Enter the 6-digit PIN shown inside Sovira PC Doctor on your Windows PC.</p>
    <input id="pinInput" class="pin-input" maxlength="6" inputmode="numeric" placeholder="000000" />
    <button id="unlockBtn" class="btn">Pair &amp; Connect</button>
    <p id="pinErr" class="muted" style="color:#fda4af;margin-top:10px;"></p>
  </div>

  <div id="transferApp" class="transfer-stack hidden">
    <div class="card">
      <h2>Send Files: Phone → PC</h2>
      <label class="drop" for="filePicker">
        <div style="font-size:16px;font-weight:800;color:#fff;">Tap to Choose Photos, Videos or Files</div>
        <div class="muted" style="margin-top:5px;">Fast local Wi-Fi • Automatic chunked resume</div>
        <input id="filePicker" type="file" multiple style="display:none;" />
      </label>
      <div id="uploadStatus" class="muted" style="margin-top:12px;"></div>
      <div class="bar-wrap"><div id="uploadBar" class="bar"></div></div>
    </div>

    <div class="card">
      <h2>Download Files: PC → Phone</h2>
      <div id="pcFilesList" class="muted">Checking files shared from PC...</div>
    </div>
  </div>
</div>
<script>
let activePin = (new URLSearchParams(location.search).get('pin') || '').trim();
const pinCard = document.getElementById('pinCard');
const transferApp = document.getElementById('transferApp');
const pairedPill = document.getElementById('pairedPill');
const pinInput = document.getElementById('pinInput');
const pinErr = document.getElementById('pinErr');
const unlockBtn = document.getElementById('unlockBtn');

function renderPcFiles(files) {
  const box = document.getElementById('pcFilesList');
  if (!files || !files.length) {
    box.innerHTML = '<p class="muted">No files shared from PC yet. Click "Share PC Files to Phone" on Windows and they will appear here automatically.</p>';
    return;
  }
  box.innerHTML = files.map(function(f, idx) {
    return '<div class="file-row"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
      f.name.replace(/</g,'&lt;') + ' <small style="color:#64748b;">(' + f.sizeMb + ' MB)</small></span>' +
      '<a class="dl-btn" href="/api/download/' + idx + '?pin=' + encodeURIComponent(activePin) + '" download>Download</a></div>';
  }).join('');
}

async function refreshSharedFiles() {
  if (!activePin) return;
  try {
    const res = await fetch('/api/files?pin=' + encodeURIComponent(activePin));
    if (res.ok) {
      const data = await res.json();
      renderPcFiles(data.sharedFiles || []);
    }
  } catch (e) {}
}

async function pairWithPin(code) {
  pinErr.textContent = '';
  unlockBtn.disabled = true;
  unlockBtn.textContent = 'Pairing...';
  try {
    const res = await fetch('/api/pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: code })
    });
    const data = await res.json().catch(function() { return {}; });
    if (!res.ok) {
      pinErr.textContent = data.error || 'Incorrect PIN. Check the 6-digit PIN on your PC.';
      unlockBtn.disabled = false;
      unlockBtn.textContent = 'Pair & Connect';
      return false;
    }
    activePin = code;
    pinCard.classList.add('hidden');
    transferApp.classList.remove('hidden');
    pairedPill.classList.remove('hidden');
    renderPcFiles(data.sharedFiles || []);
    setInterval(refreshSharedFiles, 3000);
    return true;
  } catch (err) {
    pinErr.textContent = 'Could not reach PC. Ensure both devices are on the same Wi-Fi.';
    unlockBtn.disabled = false;
    unlockBtn.textContent = 'Pair & Connect';
    return false;
  }
}

unlockBtn.addEventListener('click', function() { pairWithPin(pinInput.value.trim()); });
if (activePin.length === 6) {
  pinInput.value = activePin;
  pairWithPin(activePin);
}

// Chunked resumable upload (2 MB chunks)
document.getElementById('filePicker').addEventListener('change', async function(e) {
  const files = Array.from(e.target.files || []);
  const statusEl = document.getElementById('uploadStatus');
  const barEl = document.getElementById('uploadBar');
  const CHUNK = 2 * 1024 * 1024;

  for (const file of files) {
    const startTs = Date.now();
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
        statusEl.textContent = 'Upload paused — pick the same file again to resume from ' + Math.round((offset / file.size) * 100) + '%';
        return;
      }
      offset = end;
      const pct = Math.round((offset / file.size) * 100);
      const sec = Math.max(0.2, (Date.now() - startTs) / 1000);
      const mbps = ((offset / (1024 * 1024)) / sec).toFixed(1);
      barEl.style.width = pct + '%';
      statusEl.textContent = 'Sending ' + file.name + ' — ' + pct + '% (' + mbps + ' MB/s)';
    }
    statusEl.textContent = '✓ Saved "' + file.name + '" to PC Downloads\\\\Sovira-Transfer!';
  }
});
</script>
</body>
</html>`
}

function listenOnPreferredPort(httpServer, ports = PREFERRED_PORTS) {
  return new Promise((resolve, reject) => {
    let idx = 0
    function tryNext() {
      const port = idx < ports.length ? ports[idx++] : 0
      const onError = (err) => {
        httpServer.removeListener('listening', onListening)
        if (err.code === 'EADDRINUSE' && port !== 0) {
          tryNext()
        } else {
          reject(err)
        }
      }
      const onListening = () => {
        httpServer.removeListener('error', onError)
        const addr = httpServer.address()
        resolve(typeof addr === 'object' && addr ? addr.port : port)
      }
      httpServer.once('error', onError)
      httpServer.once('listening', onListening)
      httpServer.listen(port, '0.0.0.0')
    }
    tryNext()
  })
}

async function startWifiTransferServer(onUpdate, preferredIp = null) {
  if (server && activeState.running) {
    if (preferredIp && preferredIp !== activeState.ip) {
      return await selectWifiInterface(preferredIp, onUpdate)
    }
    return getWifiTransferState()
  }

  if (!fs.existsSync(activeState.saveDir)) {
    fs.mkdirSync(activeState.saveDir, { recursive: true })
  }

  const interfaces = listAvailableLanInterfaces()
  const chosen = (preferredIp && interfaces.find((i) => i.address === preferredIp)) || interfaces[0]
  const pin = generatePin()
  const hostname = os.hostname()

  server = http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const reqPin = parsed.searchParams.get('pin') || ''
    const remoteIp = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '')

    if (parsed.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(renderMobileTransferHtml(hostname))
    }

    if (parsed.pathname === '/api/pair' && req.method === 'POST') {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          const submittedPin = String(body.pin || '').trim()
          if (submittedPin !== activeState.pin) {
            res.writeHead(403, { 'Content-Type': 'application/json' })
            return res.end(JSON.stringify({ error: 'Incorrect 6-digit PIN. Please check your PC screen.' }))
          }

          const deviceName = detectDeviceLabel(req.headers['user-agent'])
          const deviceRecord = {
            id: `${remoteIp}`,
            name: deviceName,
            ip: remoteIp,
            connectedAt: new Date().toISOString(),
          }
          activeState.connectedDevices = [
            deviceRecord,
            ...activeState.connectedDevices.filter((d) => d.id !== deviceRecord.id),
          ].slice(0, 10)
          if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())

          res.writeHead(200, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ ok: true, hostname, sharedFiles: activeState.sharedFiles }))
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ error: 'Invalid pairing request' }))
        }
      })
      return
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
          if (offset === 0) fs.writeFileSync(target, buf)
          else fs.appendFileSync(target, buf)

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

  const port = await listenOnPreferredPort(server)
  const url = `http://${chosen.address}:${port}/?pin=${pin}`
  const qrDataUrl = await generateOfflineQr(url)

  activeState = {
    ...activeState,
    running: true,
    ip: chosen.address,
    port,
    pin,
    url,
    qrDataUrl,
    interfaces,
    connectedDevices: [],
  }
  if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
  return getWifiTransferState()
}

async function selectWifiInterface(ipAddress, onUpdate) {
  if (!activeState.running || !activeState.port || !activeState.pin) {
    return getWifiTransferState()
  }
  const interfaces = listAvailableLanInterfaces()
  const match = interfaces.find((i) => i.address === ipAddress)
  if (!match) return getWifiTransferState()

  const url = `http://${match.address}:${activeState.port}/?pin=${activeState.pin}`
  const qrDataUrl = await generateOfflineQr(url)
  activeState = {
    ...activeState,
    ip: match.address,
    url,
    qrDataUrl,
    interfaces,
  }
  if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
  return getWifiTransferState()
}

function allowWifiInWindowsFirewall() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      return resolve({ ok: true, message: 'Firewall rule not needed on this OS.' })
    }
    const cmd = `Start-Process -FilePath 'netsh.exe' -ArgumentList 'advfirewall firewall add rule name="Sovira PC Doctor Wi-Fi Transfer" dir=in action=allow protocol=TCP localport=47890-47899 profile=any' -Verb RunAs -Wait`
    execFile('powershell.exe', ['-NoProfile', '-Command', cmd], { timeout: 30000, windowsHide: true }, (err) => {
      if (err) {
        return resolve({
          ok: false,
          message: 'Firewall prompt was cancelled. Approve the Windows UAC prompt to allow phones on Public Wi-Fi.',
        })
      }
      resolve({
        ok: true,
        message: 'Windows Firewall updated — inbound Phone Wi-Fi Transfer (ports 47890–47899) is now allowed on all networks!',
      })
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
    connectedDevices: [],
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
  selectWifiInterface,
  allowWifiInWindowsFirewall,
  addSharedPcFiles,
  getWifiTransferState,
}

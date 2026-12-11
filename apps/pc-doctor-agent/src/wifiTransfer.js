const http = require('http')
const dgram = require('dgram')
const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')
const QRCode = require('qrcode')

const PREFERRED_PORTS = [47890, 47891, 47892, 47893, 47894, 47895]
const DISCOVERY_UDP_PORT = 47899
const PHONE_APK_FALLBACK_URL = 'https://www.sovira.com.ng/api/pc-doctor/phone-apk'
const VIRTUAL_ADAPTER_REGEX =
  /wintun|wireguard|tailscale|zerotier|vethernet|vmware|virtualbox|vbox|wsl|docker|loopback|nordlynx|openvpn|tap-windows/i

let server = null
let discoveryTimer = null
let discoverySocket = null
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
  // Live Full Phone Storage Bridge (populated when Sovira Phone Link connects over Wi-Fi)
  phoneBridge: {
    connected: false,
    deviceName: null,
    androidVersion: null,
    ip: null,
    port: null,
    freeGb: null,
    totalGb: null,
    shortcuts: {},
    connectedAt: null,
    lastSeenAt: null,
  },
  // Browser-mode shared phone files fallback (for iPhone or browser-only sessions)
  phoneLibrary: {
    deviceName: null,
    folderLabel: null,
    updatedAt: null,
    files: [], // { id, name, relativePath, sizeBytes, sizeMb, type, status }
  },
  pullQueue: [], // fileIds requested by PC for the connected phone to send immediately
  allowPcBrowse: true, // Lets paired phone browse PC Desktop/Downloads/Documents directly
  apkBundled: false,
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

function getPcBrowseRoot(folderKey) {
  const home = os.homedir()
  const map = {
    Downloads: path.join(home, 'Downloads'),
    Desktop: path.join(home, 'Desktop'),
    Documents: path.join(home, 'Documents'),
    Pictures: path.join(home, 'Pictures'),
  }
  return map[folderKey] || map.Downloads
}

function listPcBrowseFiles(folderKey = 'Downloads') {
  const root = getPcBrowseRoot(folderKey)
  if (!fs.existsSync(root)) return []
  try {
    return fs
      .readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .slice(0, 60)
      .map((e) => {
        const full = path.join(root, e.name)
        const st = fs.statSync(full)
        return {
          name: e.name,
          folder: folderKey,
          sizeMb: Number((st.size / (1024 * 1024)).toFixed(2)),
          mtimeMs: st.mtimeMs,
        }
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
  } catch {
    return []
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
  body { background: #070b14; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; }
  .wrap { max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; padding-bottom: 30px; }
  .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 20px; padding: 16px; }
  h1 { font-size: 20px; font-weight: 900; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #94a3b8; }
  .row-between { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
  .muted { font-size: 13px; color: #94a3b8; line-height: 1.45; }
  .pill-ok { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: rgba(16,185,129,.16); border: 1px solid rgba(16,185,129,.4); color: #34d399; font-size: 12px; font-weight: 800; margin-top: 10px; }
  .pin-input { width: 100%; background: #020617; border: 2px solid #334155; border-radius: 14px; padding: 14px; color: #67e8f9; font-size: 26px; font-weight: 900; text-align: center; letter-spacing: .25em; margin: 12px 0; outline: none; }
  .drop { display: block; border: 2px dashed #3b82f6; border-radius: 16px; padding: 20px 14px; text-align: center; background: rgba(37,99,235,.08); cursor: pointer; }
  .drop-green { border-color: #10b981; background: rgba(16,185,129,.1); }
  .btn { width: 100%; border: none; border-radius: 14px; padding: 14px; font-size: 15px; font-weight: 800; color: #fff; background: #2563eb; cursor: pointer; }
  .btn-sm { border: 1px solid #334155; background: #1e293b; color: #e2e8f0; border-radius: 10px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
  .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 10px; }
  .tab-btn { border: 1px solid #1e293b; background: #020617; color: #94a3b8; border-radius: 10px; padding: 8px 4px; font-size: 11px; font-weight: 700; cursor: pointer; }
  .tab-btn.active { background: #2563eb; color: #fff; border-color: #2563eb; }
  .bar-wrap { height: 10px; border-radius: 999px; background: #1e293b; overflow: hidden; margin-top: 10px; }
  .bar { height: 100%; width: 0%; background: linear-gradient(90deg, #2563eb, #10b981); transition: width .15s; }
  .file-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 12px; border-radius: 12px; background: #020617; border: 1px solid #1e293b; margin-top: 8px; font-size: 13px; }
  .file-meta { min-width: 0; flex: 1; }
  .file-name { font-weight: 700; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .file-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
  .dl-btn { background: #10b981; color: #052e16; text-decoration: none; font-weight: 900; padding: 9px 14px; border-radius: 10px; font-size: 12px; flex-shrink: 0; }
  .transfer-stack { display: flex; flex-direction: column; gap: 14px; }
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
    <p class="muted" style="margin-top:4px;">Enter the 6-digit PIN shown inside Sovira PC Doctor on your Windows PC.</p>
    <input id="pinInput" class="pin-input" maxlength="6" inputmode="numeric" placeholder="000000" />
    <button id="unlockBtn" class="btn">Pair &amp; Connect</button>
    <p id="pinErr" class="muted" style="color:#fda4af;margin-top:10px;"></p>
  </div>

  <div id="transferApp" class="transfer-stack hidden">
    <!-- 1. PC -> PHONE SHARED FILES (WITH INSTANT CACHE-BUSTED SYNC) -->
    <div class="card">
      <div class="row-between">
        <h2>Files From PC → Phone</h2>
        <button id="refreshPcBtn" type="button" class="btn-sm">Refresh</button>
      </div>
      <div id="pcFilesList" class="muted">Checking files shared from PC...</div>
    </div>

    <!-- 2. FULL PHONE FILE MANAGER ON PC (SOVIRA PHONE LINK ANDROID APP + BROWSER FALLBACK) -->
    <div class="card" style="border-color:#065f46;background:linear-gradient(180deg,#06241d 0%,#0f172a 100%);">
      <div class="row-between">
        <h2 style="color:#6ee7b7;">Browse ALL Phone Folders From PC</h2>
        <span class="muted" style="font-size:11px;font-weight:800;color:#34d399;">No USB Needed</span>
      </div>
      <p class="muted" style="margin-bottom:12px;">
        Mobile browsers block automatic access to phone storage. Install our tiny <strong>Sovira Phone Link</strong> helper (~50 KB, downloads offline right from your PC!) to view <strong>Downloads, Camera, Documents, Pictures, WhatsApp &amp; ALL folders</strong> on your Windows PC automatically!
      </p>
      <a class="btn" href="/Sovira-Phone-Link.apk" download="Sovira-Phone-Link.apk" style="display:block;text-align:center;text-decoration:none;background:#059669;margin-bottom:10px;">
        Download Sovira Phone Link (Android • Offline)
      </a>
      <p class="muted" style="font-size:11px;margin-bottom:10px;">
        After installing, open <strong>Sovira Phone Link</strong> → tap <strong>Allow All Files Access</strong> → enter PIN shown on PC.
      </p>
      <div style="border-top:1px solid #1e293b;padding-top:10px;margin-top:6px;">
        <div class="row-between" style="margin-bottom:6px;">
          <span class="muted" style="font-size:11px;">Or share selected files via browser (iPhone / Quick):</span>
          <span id="mountedCountPill" class="muted" style="font-weight:700;color:#34d399;"></span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <label class="drop drop-green" for="phoneMultiPicker" style="padding:10px 8px;">
            <div style="font-size:12px;font-weight:800;color:#6ee7b7;">Pick Phone Files</div>
            <input id="phoneMultiPicker" type="file" multiple style="display:none;" />
          </label>
          <label class="drop drop-green" for="phoneFolderPicker" style="padding:10px 8px;">
            <div style="font-size:12px;font-weight:800;color:#6ee7b7;">Pick Folder</div>
            <input id="phoneFolderPicker" type="file" webkitdirectory directory multiple style="display:none;" />
          </label>
        </div>
        <div id="pullStatus" class="muted" style="margin-top:8px;color:#67e8f9;"></div>
      </div>
    </div>

    <!-- 3. DIRECT SEND PHONE -> PC -->
    <div class="card">
      <div class="row-between">
        <h2>Send Directly: Phone → PC</h2>
      </div>
      <label class="drop" for="filePicker">
        <div style="font-size:15px;font-weight:800;color:#fff;">Tap to Send Photos, Videos or Docs Now</div>
        <div class="muted" style="margin-top:4px;font-size:12px;">Fast local Wi-Fi • Automatic chunked resume</div>
        <input id="filePicker" type="file" multiple style="display:none;" />
      </label>
      <div id="uploadStatus" class="muted" style="margin-top:10px;"></div>
      <div class="bar-wrap"><div id="uploadBar" class="bar"></div></div>
    </div>

    <!-- 4. BROWSE PC FOLDERS FROM PHONE -->
    <div class="card">
      <div class="row-between">
        <h2>Browse PC Folders</h2>
        <button id="refreshBrowseBtn" type="button" class="btn-sm">Reload</button>
      </div>
      <div class="tabs">
        <button type="button" class="tab-btn active" data-folder="Downloads">Downloads</button>
        <button type="button" class="tab-btn" data-folder="Desktop">Desktop</button>
        <button type="button" class="tab-btn" data-folder="Documents">Documents</button>
        <button type="button" class="tab-btn" data-folder="Pictures">Pictures</button>
      </div>
      <div id="pcBrowseList" class="muted">Loading PC files...</div>
    </div>
  </div>
</div>
<script>
let activePin = (new URLSearchParams(location.search).get('pin') || '').trim();
let activeBrowseFolder = 'Downloads';
const mountedFileMap = new Map(); // id -> File object held live in memory for instant Pull-to-PC!
let pullingBusy = false;

const pinCard = document.getElementById('pinCard');
const transferApp = document.getElementById('transferApp');
const pairedPill = document.getElementById('pairedPill');
const pinInput = document.getElementById('pinInput');
const pinErr = document.getElementById('pinErr');
const unlockBtn = document.getElementById('unlockBtn');

function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderPcFiles(files) {
  const box = document.getElementById('pcFilesList');
  if (!files || !files.length) {
    box.innerHTML = '<p class="muted">No files shared from PC yet. Click "Share PC Files to Phone" on Windows — they will appear here automatically in 2 seconds.</p>';
    return;
  }
  box.innerHTML = files.map(function(f, idx) {
    return '<div class="file-row"><div class="file-meta"><div class="file-name">' + esc(f.name) +
      '</div><div class="file-sub">' + f.sizeMb + ' MB • Ready from PC</div></div>' +
      '<a class="dl-btn" href="/api/download/' + idx + '?pin=' + encodeURIComponent(activePin) + '&_t=' + Date.now() + '" download="' + esc(f.name) + '">Save to Phone</a></div>';
  }).join('');
}

function renderPcBrowseFiles(files) {
  const box = document.getElementById('pcBrowseList');
  if (!files || !files.length) {
    box.innerHTML = '<p class="muted">No files in PC ' + esc(activeBrowseFolder) + ' folder.</p>';
    return;
  }
  box.innerHTML = files.slice(0, 30).map(function(f) {
    return '<div class="file-row"><div class="file-meta"><div class="file-name">' + esc(f.name) +
      '</div><div class="file-sub">' + f.sizeMb + ' MB • PC ' + esc(f.folder) + '</div></div>' +
      '<a class="dl-btn" href="/api/pc-browse-download?pin=' + encodeURIComponent(activePin) + '&folder=' + encodeURIComponent(f.folder) + '&name=' + encodeURIComponent(f.name) + '" download="' + esc(f.name) + '">Save</a></div>';
  }).join('');
}

async function uploadSingleFile(file, statusEl, barEl, pullId) {
  const CHUNK = 2 * 1024 * 1024;
  const startTs = Date.now();
  const offRes = await fetch('/api/upload-offset?pin=' + encodeURIComponent(activePin) + '&name=' + encodeURIComponent(file.name) + '&_t=' + Date.now(), { cache: 'no-store' });
  let offset = offRes.ok ? ((await offRes.json()).offset || 0) : 0;
  if (offset >= file.size) offset = 0;

  while (offset < file.size) {
    const end = Math.min(file.size, offset + CHUNK);
    const slice = file.slice(offset, end);
    const q = '/api/upload-chunk?pin=' + encodeURIComponent(activePin) +
      '&name=' + encodeURIComponent(file.name) +
      '&offset=' + offset +
      '&total=' + file.size +
      (pullId ? '&pullId=' + encodeURIComponent(pullId) : '') +
      '&_t=' + Date.now();
    const res = await fetch(q, { method: 'POST', body: slice, cache: 'no-store' });
    if (!res.ok) throw new Error('Interrupted at ' + Math.round((offset / file.size) * 100) + '%');
    offset = end;
    const pct = Math.round((offset / file.size) * 100);
    const sec = Math.max(0.15, (Date.now() - startTs) / 1000);
    const mbps = ((offset / (1024 * 1024)) / sec).toFixed(1);
    if (barEl) barEl.style.width = pct + '%';
    if (statusEl) statusEl.textContent = 'Sending ' + file.name + ' — ' + pct + '% (' + mbps + ' MB/s)';
  }
  if (statusEl) statusEl.textContent = '✓ Saved "' + file.name + '" to PC Downloads\\\\Sovira-Transfer!';
}

async function pollPcUpdates() {
  if (!activePin) return;
  try {
    const res = await fetch('/api/files?pin=' + encodeURIComponent(activePin) + '&_t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    renderPcFiles(data.sharedFiles || []);

    // Handle any remote "Pull to PC" file requests triggered from the Windows PC File Explorer!
    const pullQueue = data.pullQueue || [];
    if (!pullingBusy && pullQueue.length > 0) {
      pullingBusy = true;
      const pullStatus = document.getElementById('pullStatus');
      const barEl = document.getElementById('uploadBar');
      try {
        for (const fileId of pullQueue) {
          const f = mountedFileMap.get(fileId);
          if (f) {
            pullStatus.textContent = 'PC requested "' + f.name + '" — sending over Wi-Fi...';
            await uploadSingleFile(f, pullStatus, barEl, fileId);
          }
        }
      } catch (err) {
        pullStatus.textContent = 'Transfer paused: ' + err.message;
      } finally {
        pullingBusy = false;
      }
    }
  } catch (e) {}
}

async function loadPcBrowseFolder(folder) {
  activeBrowseFolder = folder;
  document.querySelectorAll('.tab-btn').forEach(function(b) {
    b.classList.toggle('active', b.getAttribute('data-folder') === folder);
  });
  try {
    const res = await fetch('/api/pc-browse?pin=' + encodeURIComponent(activePin) + '&folder=' + encodeURIComponent(folder) + '&_t=' + Date.now(), { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      renderPcBrowseFiles(data.files || []);
    }
  } catch (e) {}
}

async function mountPhoneFiles(fileList) {
  const files = Array.from(fileList || []).filter(function(f) { return f && f.size > 0; });
  if (!files.length) return;
  mountedFileMap.clear();
  const manifest = files.slice(0, 300).map(function(f, idx) {
    const id = 'pf_' + idx + '_' + f.size;
    mountedFileMap.set(id, f);
    const rel = f.webkitRelativePath || f.name;
    return {
      id: id,
      name: f.name,
      relativePath: rel,
      sizeBytes: f.size,
      sizeMb: Number((f.size / (1024 * 1024)).toFixed(2)),
      type: f.type || 'file'
    };
  });

  const firstRel = manifest[0].relativePath || '';
  const folderLabel = firstRel.includes('/') ? firstRel.split('/')[0] : 'Selected Phone Files';

  const res = await fetch('/api/phone-library?pin=' + encodeURIComponent(activePin) + '&_t=' + Date.now(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folderLabel: folderLabel, files: manifest })
  });
  if (res.ok) {
    document.getElementById('mountedCountPill').textContent = manifest.length + ' files visible on PC';
    document.getElementById('pullStatus').textContent =
      '✓ Shared "' + folderLabel + '" (' + manifest.length + ' files) with your PC! You can now browse & pull any file from Windows.';
  }
}

async function pairWithPin(code) {
  pinErr.textContent = '';
  unlockBtn.disabled = true;
  unlockBtn.textContent = 'Pairing...';
  try {
    const res = await fetch('/api/pair?_t=' + Date.now(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: code }),
      cache: 'no-store'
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
    loadPcBrowseFolder('Downloads');
    setInterval(pollPcUpdates, 1500);
    return true;
  } catch (err) {
    pinErr.textContent = 'Could not reach PC. Ensure both devices are on the same Wi-Fi.';
    unlockBtn.disabled = false;
    unlockBtn.textContent = 'Pair & Connect';
    return false;
  }
}

unlockBtn.addEventListener('click', function() { pairWithPin(pinInput.value.trim()); });
document.getElementById('refreshPcBtn').addEventListener('click', pollPcUpdates);
document.getElementById('refreshBrowseBtn').addEventListener('click', function() { loadPcBrowseFolder(activeBrowseFolder); });
document.querySelectorAll('.tab-btn').forEach(function(btn) {
  btn.addEventListener('click', function() { loadPcBrowseFolder(btn.getAttribute('data-folder')); });
});
document.getElementById('phoneFolderPicker').addEventListener('change', function(e) { mountPhoneFiles(e.target.files); });
document.getElementById('phoneMultiPicker').addEventListener('change', function(e) { mountPhoneFiles(e.target.files); });
document.getElementById('filePicker').addEventListener('change', async function(e) {
  const files = Array.from(e.target.files || []);
  const statusEl = document.getElementById('uploadStatus');
  const barEl = document.getElementById('uploadBar');
  for (const file of files) {
    try {
      await uploadSingleFile(file, statusEl, barEl, null);
    } catch (err) {
      statusEl.textContent = 'Upload paused (' + err.message + ') — pick the file again to resume.';
      return;
    }
  }
});

if (activePin.length === 6) {
  pinInput.value = activePin;
  pairWithPin(activePin);
}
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
        if (err.code === 'EADDRINUSE' && port !== 0) tryNext()
        else reject(err)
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
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('Expires', '0')

    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const reqPin = parsed.searchParams.get('pin') || ''
    const remoteIp = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '')

    if (parsed.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(renderMobileTransferHtml(hostname))
    }

    // Serve bundled Sovira Phone Link Android APK 100% offline directly over local Wi-Fi!
    if (parsed.pathname === '/Sovira-Phone-Link.apk' && req.method === 'GET') {
      const apkPath = findBundledPhoneApk()
      if (apkPath && fs.existsSync(apkPath)) {
        const stat = fs.statSync(apkPath)
        res.writeHead(200, {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Length': stat.size,
          'Content-Disposition': 'attachment; filename="Sovira-Phone-Link.apk"',
        })
        return fs.createReadStream(apkPath).pipe(res)
      }
      res.writeHead(302, { Location: PHONE_APK_FALLBACK_URL })
      return res.end()
    }

    // Native Android companion app (Sovira Phone Link) registers its full Wi-Fi file server here!
    if (parsed.pathname === '/api/phone-bridge/register' && req.method === 'POST') {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          if (String(body.pin || '').trim() !== activeState.pin) {
            res.writeHead(403, { 'Content-Type': 'application/json' })
            return res.end(JSON.stringify({ error: 'Incorrect 6-digit PIN' }))
          }
          const effectiveIp =
            remoteIp && remoteIp !== '127.0.0.1' && remoteIp !== '::1'
              ? remoteIp
              : String(body.phoneIp || remoteIp || '127.0.0.1')
          const phonePort = Number(body.phonePort || 47895)
          const deviceName = String(body.deviceName || 'Android Phone')
          const nowIso = new Date().toISOString()

          activeState.phoneBridge = {
            connected: true,
            deviceName,
            androidVersion: body.androidVersion ? String(body.androidVersion) : null,
            ip: effectiveIp,
            port: phonePort,
            freeGb: typeof body.freeGb === 'number' ? body.freeGb : null,
            totalGb: typeof body.totalGb === 'number' ? body.totalGb : null,
            shortcuts: body.shortcuts && typeof body.shortcuts === 'object' ? body.shortcuts : {},
            connectedAt: activeState.phoneBridge.connectedAt || nowIso,
            lastSeenAt: nowIso,
          }

          const deviceRecord = {
            id: effectiveIp,
            name: `${deviceName} (Full File Manager)`,
            ip: effectiveIp,
            connectedAt: nowIso,
          }
          activeState.connectedDevices = [
            deviceRecord,
            ...activeState.connectedDevices.filter((d) => d.id !== deviceRecord.id),
          ].slice(0, 10)

          if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
          res.writeHead(200, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ ok: true, hostname, registeredIp: effectiveIp }))
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ error: 'Invalid bridge registration payload' }))
        }
      })
      return
    }

    if (parsed.pathname === '/api/pair' && req.method === 'POST') {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          if (String(body.pin || '').trim() !== activeState.pin) {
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
      return res.end(
        JSON.stringify({
          sharedFiles: activeState.sharedFiles,
          pullQueue: activeState.pullQueue,
        })
      )
    }

    // Phone uploads its mounted folder/file directory so Windows PC can browse phone files!
    if (parsed.pathname === '/api/phone-library' && req.method === 'POST') {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          const files = Array.isArray(body.files) ? body.files.slice(0, 300) : []
          activeState.phoneLibrary = {
            deviceName: detectDeviceLabel(req.headers['user-agent']),
            folderLabel: String(body.folderLabel || 'Phone Storage'),
            updatedAt: new Date().toISOString(),
            files: files.map((f) => ({
              id: String(f.id),
              name: String(f.name || 'file'),
              relativePath: String(f.relativePath || f.name || 'file'),
              sizeBytes: Number(f.sizeBytes || 0),
              sizeMb: Number(f.sizeMb || 0),
              type: String(f.type || 'file'),
              status: 'on_phone',
            })),
          }
          if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
          res.writeHead(200, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ ok: true, count: activeState.phoneLibrary.files.length }))
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ error: 'Invalid phone library payload' }))
        }
      })
      return
    }

    // Browse PC folders from phone (Downloads, Desktop, Documents, Pictures)
    if (parsed.pathname === '/api/pc-browse' && req.method === 'GET') {
      if (!activeState.allowPcBrowse) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ files: [] }))
      }
      const folder = parsed.searchParams.get('folder') || 'Downloads'
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ files: listPcBrowseFiles(folder) }))
    }

    if (parsed.pathname === '/api/pc-browse-download' && req.method === 'GET') {
      if (!activeState.allowPcBrowse) {
        res.writeHead(403)
        return res.end('PC browsing disabled')
      }
      const folder = parsed.searchParams.get('folder') || 'Downloads'
      const safeName = path.basename(parsed.searchParams.get('name') || '')
      const fullPath = path.join(getPcBrowseRoot(folder), safeName)
      if (!safeName || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        res.writeHead(404)
        return res.end('File not found')
      }
      const stat = fs.statSync(fullPath)
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(safeName)}"`,
        'Content-Type': 'application/octet-stream',
      })
      return fs.createReadStream(fullPath).pipe(res)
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
      const pullId = parsed.searchParams.get('pullId') || ''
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
            ].slice(0, 30)

            if (pullId) {
              activeState.pullQueue = activeState.pullQueue.filter((id) => id !== pullId)
              activeState.phoneLibrary.files = activeState.phoneLibrary.files.map((f) =>
                f.id === pullId ? { ...f, status: 'saved_to_pc' } : f
              )
            }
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
      fileItem.downloadedCount = (fileItem.downloadedCount || 0) + 1
      if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())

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
    pullQueue: [],
    phoneBridge: {
      connected: false,
      deviceName: null,
      androidVersion: null,
      ip: null,
      port: null,
      freeGb: null,
      totalGb: null,
      shortcuts: {},
      connectedAt: null,
      lastSeenAt: null,
    },
    phoneLibrary: { deviceName: null, folderLabel: null, updatedAt: null, files: [] },
    apkBundled: Boolean(findBundledPhoneApk()),
  }
  startLanDiscoveryBeacon()
  if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
  return getWifiTransferState()
}

function findBundledPhoneApk() {
  const candidates = [
    path.join(__dirname, '..', 'assets', 'Sovira-Phone-Link.apk'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'assets', 'Sovira-Phone-Link.apk'),
    path.join(process.resourcesPath || '', 'assets', 'Sovira-Phone-Link.apk'),
  ]
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p) && fs.statSync(p).isFile()) return p
    } catch {
      // ignore
    }
  }
  return null
}

function startLanDiscoveryBeacon() {
  stopLanDiscoveryBeacon()
  try {
    discoverySocket = dgram.createSocket('udp4')
    discoverySocket.on('error', () => {})
    discoverySocket.bind(() => {
      try {
        discoverySocket.setBroadcast(true)
      } catch {
        // ignore
      }
      const sendBeacon = () => {
        if (!activeState.running || !discoverySocket) return
        try {
          const payload = Buffer.from(
            JSON.stringify({
              app: 'sovira-pc-doctor',
              host: os.hostname(),
              ip: activeState.ip,
              port: activeState.port,
            })
          )
          discoverySocket.send(payload, 0, payload.length, DISCOVERY_UDP_PORT, '255.255.255.255')
        } catch {
          // ignore
        }
      }
      sendBeacon()
      discoveryTimer = setInterval(sendBeacon, 2500)
    })
  } catch {
    // ignore UDP errors
  }
}

function stopLanDiscoveryBeacon() {
  if (discoveryTimer) {
    clearInterval(discoveryTimer)
    discoveryTimer = null
  }
  if (discoverySocket) {
    try {
      discoverySocket.close()
    } catch {
      // ignore
    }
    discoverySocket = null
  }
}

function phoneBridgeRequestJson(endpointPath) {
  return new Promise((resolve, reject) => {
    const b = activeState.phoneBridge
    if (!b || !b.connected || !b.ip || !b.port) {
      return reject(new Error('Phone Link is not connected. Open Sovira Phone Link on your Android phone first.'))
    }
    const sep = endpointPath.includes('?') ? '&' : '?'
    const fullUrl = `http://${b.ip}:${b.port}${endpointPath}${sep}pin=${encodeURIComponent(activeState.pin || '')}`
    const req = http.get(fullUrl, { timeout: 10000 }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        try {
          const text = Buffer.concat(chunks).toString('utf8')
          const data = JSON.parse(text || '{}')
          if (res.statusCode !== 200) {
            return reject(new Error(data.error || `Phone returned HTTP ${res.statusCode}`))
          }
          resolve(data)
        } catch (e) {
          reject(new Error('Invalid response from phone'))
        }
      })
    })
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('Phone did not respond. Keep Sovira Phone Link open on your phone screen.'))
    })
    req.on('error', (err) => {
      reject(new Error(`Could not reach phone (${err.code || err.message}). Keep Sovira Phone Link open.`))
    })
  })
}

async function browsePhoneBridge(relPath = '') {
  const data = await phoneBridgeRequestJson(`/api/list?path=${encodeURIComponent(relPath || '')}`)
  return {
    ok: true,
    path: data.path || '',
    exists: data.exists !== false,
    items: Array.isArray(data.items) ? data.items : [],
    bridge: activeState.phoneBridge,
  }
}

async function searchPhoneBridge(queryText = '', relPath = '') {
  const data = await phoneBridgeRequestJson(
    `/api/search?q=${encodeURIComponent(queryText || '')}&path=${encodeURIComponent(relPath || '')}`
  )
  return {
    ok: true,
    query: queryText,
    items: Array.isArray(data.items) ? data.items : [],
  }
}

function downloadFromPhoneBridge(relPath, fileName, onUpdate) {
  return new Promise((resolve, reject) => {
    const b = activeState.phoneBridge
    if (!b || !b.connected || !b.ip || !b.port) {
      return reject(new Error('Phone Link is not connected.'))
    }
    if (!fs.existsSync(activeState.saveDir)) {
      fs.mkdirSync(activeState.saveDir, { recursive: true })
    }
    const safeName = path.basename(fileName || relPath || `phone-file-${Date.now()}`)
    const target = path.join(activeState.saveDir, safeName)
    const fullUrl = `http://${b.ip}:${b.port}/api/download?path=${encodeURIComponent(relPath)}&pin=${encodeURIComponent(activeState.pin || '')}`

    const req = http.get(fullUrl, { timeout: 60000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error(`Phone returned HTTP ${res.statusCode}`))
      }
      const ws = fs.createWriteStream(target)
      res.pipe(ws)
      ws.on('finish', () => {
        ws.close(() => {
          const sizeBytes = fs.existsSync(target) ? fs.statSync(target).size : 0
          const sizeMb = Number((sizeBytes / (1024 * 1024)).toFixed(2))
          activeState.receivedFiles = [
            {
              name: safeName,
              path: target,
              sizeMb,
              receivedAt: new Date().toISOString(),
            },
            ...activeState.receivedFiles.filter((f) => f.name !== safeName),
          ].slice(0, 30)
          if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
          resolve({ ok: true, name: safeName, savedPath: target, sizeMb })
        })
      })
      ws.on('error', (err) => reject(err))
    })
    req.on('error', (err) => reject(err))
  })
}

function uploadToPhoneBridge(localFilePath, targetPhoneDir = 'Download', onUpdate) {
  return new Promise((resolve, reject) => {
    const b = activeState.phoneBridge
    if (!b || !b.connected || !b.ip || !b.port) {
      return reject(new Error('Phone Link is not connected.'))
    }
    if (!localFilePath || !fs.existsSync(localFilePath)) {
      return reject(new Error('Selected PC file does not exist.'))
    }
    const stat = fs.statSync(localFilePath)
    const fileName = path.basename(localFilePath)
    const destDir = targetPhoneDir || 'Download'
    const reqPath = `/api/upload?dir=${encodeURIComponent(destDir)}&name=${encodeURIComponent(fileName)}&pin=${encodeURIComponent(activeState.pin || '')}`

    const req = http.request(
      {
        hostname: b.ip,
        port: b.port,
        path: reqPath,
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Length': stat.size,
        },
        timeout: 180000,
      },
      (res) => {
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          if (res.statusCode !== 200) {
            return reject(new Error(`Upload failed (HTTP ${res.statusCode})`))
          }
          const sizeMb = Number((stat.size / (1024 * 1024)).toFixed(2))
          const existing = activeState.sharedFiles.find((f) => f.path === localFilePath)
          const updatedItem = {
            name: fileName,
            path: localFilePath,
            sizeMb,
            downloadedCount: (existing?.downloadedCount || 0) + 1,
            sentDirectToPhone: true,
            savedOnPhoneFolder: destDir,
            sentAt: new Date().toISOString(),
          }
          activeState.sharedFiles = [
            updatedItem,
            ...activeState.sharedFiles.filter((f) => f.path !== localFilePath),
          ].slice(0, 30)
          if (typeof onUpdate === 'function') onUpdate(getWifiTransferState())
          resolve({ ok: true, name: fileName, dir: destDir, sizeMb })
        })
      }
    )
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('Upload timed out. Keep Sovira Phone Link open on your phone screen.'))
    })
    req.on('error', (err) => reject(err))
    fs.createReadStream(localFilePath).pipe(req)
  })
}

function requestPullFromPhone(fileId, onUpdate) {
  if (!fileId) return getWifiTransferState()
  if (!activeState.pullQueue.includes(fileId)) {
    activeState.pullQueue = [...activeState.pullQueue, fileId]
  }
  activeState.phoneLibrary.files = activeState.phoneLibrary.files.map((f) =>
    f.id === fileId ? { ...f, status: 'pulling' } : f
  )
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
  stopLanDiscoveryBeacon()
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
    pullQueue: [],
    phoneBridge: {
      connected: false,
      deviceName: null,
      androidVersion: null,
      ip: null,
      port: null,
      freeGb: null,
      totalGb: null,
      shortcuts: {},
      connectedAt: null,
      lastSeenAt: null,
    },
    phoneLibrary: { deviceName: null, folderLabel: null, updatedAt: null, files: [] },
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
        downloadedCount: 0,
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
  return {
    ...activeState,
    phoneBridge: {
      ...(activeState.phoneBridge || {}),
      shortcuts: { ...((activeState.phoneBridge && activeState.phoneBridge.shortcuts) || {}) },
    },
    phoneLibrary: {
      ...activeState.phoneLibrary,
      files: [...(activeState.phoneLibrary.files || [])],
    },
  }
}

module.exports = {
  startWifiTransferServer,
  stopWifiTransferServer,
  selectWifiInterface,
  allowWifiInWindowsFirewall,
  addSharedPcFiles,
  requestPullFromPhone,
  browsePhoneBridge,
  searchPhoneBridge,
  downloadFromPhoneBridge,
  uploadToPhoneBridge,
  getWifiTransferState,
}

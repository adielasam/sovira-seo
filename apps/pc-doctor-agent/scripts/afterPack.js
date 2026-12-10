const fs = require('fs')
const path = require('path')

// Runs automatically after electron-builder unpacks Electron into dist/win-unpacked
// Removes 54 unused Chromium language .pak files (~41 MB) and keeps only en-US.pak
exports.default = async function afterPack(context) {
  const localesDir = path.join(context.appOutDir, 'locales')
  if (!fs.existsSync(localesDir)) return

  let removedCount = 0
  let savedBytes = 0

  for (const file of fs.readdirSync(localesDir)) {
    if (file.toLowerCase() === 'en-us.pak') continue
    const full = path.join(localesDir, file)
    try {
      const st = fs.statSync(full)
      fs.unlinkSync(full)
      removedCount++
      savedBytes += st.size
    } catch {
      // ignore
    }
  }

  console.log(
    `[afterPack] Stripped ${removedCount} unused Electron locales (saved ${(savedBytes / (1024 * 1024)).toFixed(1)} MB)`
  )
}

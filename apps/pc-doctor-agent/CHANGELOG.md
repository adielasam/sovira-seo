# Sovira PC Doctor — Changelog

## v1.5.1 (2026-12-11) — Direct PC → Phone Auto-Push + In-App PC Folder Browser Inside Sovira Phone Link
- **Direct PC → Phone File Send:** Clicking **Share PC Files to Phone** on Windows now **automatically pushes files straight into your phone's `Download` folder** when `Sovira Phone Link` is connected (and marks them `Sent straight to Phone Download ✓`), plus indexes them immediately in Android Files & Gallery via `MediaScannerConnection`.
- **View & Save PC Files Inside `Sovira Phone Link` (Android v1.5.1):** Added a live **Files Sent From PC → This Phone** list AND a built-in **Browse PC Folders** section (`Downloads`, `Desktop`, `Documents`, `Pictures`) right inside `Sovira Phone Link` with 1-tap **Save** straight into Phone Downloads!

## v1.5.0 (2026-12-11) — Full Wi-Fi Phone File Manager on PC (Zero USB Needed!)
- **New `Sovira Phone Link` Android Companion App (~50 KB, bundled offline inside the PC app!):** Download it right from the QR code page on your phone over local Wi-Fi (no internet required), grant All Files Access once, and enter the 6-digit PIN.
- **Full Browse Phone Folders Directly Inside Windows Sovira PC Doctor:** Exact mirror of how your phone browses PC folders — tabs for **All Storage, Downloads, Camera, Pictures, Documents, WhatsApp, Videos, Music**, full subfolder navigation (`← Up`), instant search across ALL phone files, 1-click **Save to PC**, and **Upload PC File Here** straight into any phone folder over local Wi-Fi (no USB Explorer!).
- **Automatic Wi-Fi PC Discovery:** Sovira PC Doctor broadcasts a local UDP discovery beacon so `Sovira Phone Link` finds your Windows PC automatically on the same Wi-Fi.

## v1.4.3 (2026-12-11) — Two-Way File Manager (Phone Explorer on PC + PC Folder Browser on Phone)
- Fixed Android Chrome aggressive caching on `GET /api/files` (`&_t=` cache-buster + `no-store` headers + manual **Refresh** button + 1.5s live sync) so PC → Phone files appear instantly on your phone!
- Added **Connected Phone File Manager** right inside Windows Sovira PC Doctor: tap **Mount Phone Folder** (or **Expose Selected Files**) on your phone, then search & browse all phone files directly on Windows and click **Pull to PC** to transfer any file over local Wi-Fi!
- Added **Browse PC Folders** on the phone (Downloads, Desktop, Documents, Pictures) so you can grab any file from your PC directly onto your phone + **USB Phone Explorer** shortcut.

## v1.4.2 (2026-12-11) — Bulletproof Local Wi-Fi Phone ↔ PC Pairing
- Fixed mobile pairing UI CSS visibility bug (`!important` on `.hidden`) and added real `POST /api/pair` handshake that immediately displays **Connected Phones** live inside the Windows app.
- Added **Wi-Fi / PC Mobile Hotspot Network Switcher** (automatically excludes VPN adapters like Wintun and lets you switch cleanly between Router Wi-Fi and Windows Mobile Hotspot `192.168.137.1` in 1 click).
- Switched to stable ports (`47890–47895`), added automatic Windows Firewall rule on install + a 1-click **Allow Firewall** button inside the app, and auto-refreshing PC → Phone file list every 3 seconds.

## v1.4.1 (2026-12-11) — Free Launch Edition + 100% Offline Local Wi-Fi Transfer
- **100% Free Launch Mode:** All 12 tools unlocked free right now with automatic background updates (future Pro licensing can be toggled anytime from the server via `PC_DOCTOR_REQUIRE_LICENSE=true`).
- **100% Offline Local QR Code & Wi-Fi Transfer:** QR code now generates completely locally offline (`qrcode` data URL) with zero internet dependency — works over any local Wi-Fi router or phone hotspot with zero mobile data used.

## v1.4.0 (2026-12-11) — Full Premium Edition & Hardware-Locked Licensing
- **Hardware-Locked One-Time Licensing (₦4,000 / PC):**
  - 14-day full-feature Free Trial tracked by Hardware DNA, then requires a creator/Paystack-issued `SOV-XXXX-XXXX-XXXX` activation key.
  - Strictly locks each activation key to 1 PC (Motherboard UUID + Disk Serial + MAC). Same key on a 2nd PC is rejected; reinstalling or formatting the same PC restores Lifetime Pro automatically for free.
  - 14-day offline grace period with periodic background verification and zero hard-coded master keys.
  - Creator Admin Panel (`/pc-doctor-app/admin`) to generate single/bulk school codes, revoke, reset transfers, search buyers/PCs, and track revenue & active trials.
  - Paystack instant-code checkout + Bank Transfer (`0138909032`, WhatsApp receipt to `+2348162337303`).
- **One-Tap Boost + CPU/RAM Guard:** Alerts when CPU or RAM stays above 85% for 2+ minutes, flags the top memory hog, safely closes selected non-system apps with Before → After % reporting.
- **Browser Saver:** Detects Chrome, Edge, Brave, and Firefox memory footprint (e.g. 4GB+ Chrome tabs) and safely closes or restarts cleanly with tab restore.
- **Startup Manager Restore:** Enable/disable Windows startup apps with 1-click Restore Defaults.
- **Heat & Battery Health:** Live CPU temperature, `powercfg /batteryreport` capacity & wear %, and shutdown/overheat risk warnings.
- **Deep Undelete (`winfr`):** Guided Microsoft Windows File Recovery NTFS scan with honest warnings and safe separate restore destination.
- **Pre-Format Emergency Vault:** One-click backup of `Documents`, `Desktop`, and `Pictures`.
- **Encrypted Licence Key Vault:** Detects Windows OEM key and encrypts saved software serial keys (AES-256-GCM) tied to PC Hardware DNA.
- **Remote Theft Lock & Loud Alarm:** Owner-triggered remote workstation lock + audible theft alarm + Find My PC live map.
- **SMART Disk Predictor & Windows Security Check:** Physical disk SMART failure check + Windows Defender & Firewall health.
- **1-Click Software Updater (`winget`):** Scans and updates outdated Windows software in 1 click.
- **Scheduled Auto-Clean & Pre-Exam Lab Mode:** Daily/Weekly auto-clean schedule + 1-tap Pre-Exam Lab Mode.
- **Offline Phone ↔ PC Wi-Fi File Transfer:** Zero-internet LAN server with 6-digit PIN, QR code, chunked upload resume, and Range download resume (20× faster than Bluetooth).

## v1.3.0
- Fixed false 99% CPU spike during scans, added Health Score Legend (`80–100 Normal`, `55–79 Fair`, `0–54 Needs Clean`), Deleted File Recovery, PC Hardware DNA App Vault, and Find My PC GPS/IP Tracker.

## v1.2.0
- Consumer rebrand (removed internal database labels), Boost RAM, Running Processes viewer, Startup toggles, Fluent UI icons.

## v1.1.2
- Worker threads eliminating `(Not Responding)` freezes, instant `ready-to-show` startup (no blank screen), guided Desktop Shortcut checkbox in Windows installer, and NTFS LZX compression (~64% smaller `C:` disk footprint).

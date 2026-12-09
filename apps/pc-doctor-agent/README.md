# Sovira PC Doctor — Windows Desktop Agent (Electron)

Lightweight Windows background agent that checks CPU, RAM, disk space (C:), startup apps, and temp files every **60 seconds**, calculates a **0–100 Health Score**, and connects securely to your Sovira PC Doctor dashboard (`https://www.sovira.com.ng/pc-doctor-app` or `https://pc-doctor.sovira.com.ng`) via an owner-verified 6-character pairing code.

## Run on Windows

```powershell
cd apps/pc-doctor-agent
npm install
npm start
```

1. Open `https://www.sovira.com.ng/pc-doctor-app` (or `https://pc-doctor.sovira.com.ng`) on your iPhone and log in.
2. Tap **Connect New Windows PC** to generate a single-use 6-character code (e.g. `K7M-9XP`).
3. Enter that code in the Sovira PC Doctor Windows Agent and click **Connect PC to My Account**.
4. Close the window anytime — the agent keeps running silently in the Windows System Tray!

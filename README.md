<div align="center">
  <img src="windows/assets/icon.png" width="128" height="128" alt="Radio DIAL VI Logo" />
  <h1>GTA6-RADIO (Radio DIAL VI for Windows)</h1>
  <p>A GTA VI–style full-screen Windows Radio HUD, Bilibili DASH / YouTube broadcast player, real-time NVML/WASAPI telemetry HUD, and native Windows Apple Music controller.</p>
  <p>
    <a href="https://github.com/AutumnRM/GTA6-RADIO/releases/latest"><strong>Download Windows Release (.exe)</strong></a> ·
    <a href="windows/README.md">中文文档 / Windows Guide</a> ·
    <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL">Upstream Project (macOS)</a>
  </p>
</div>

---

> **⚠️ Legal Disclaimer & Non-Commercial Notice**  
> - **For personal learning, research, and non-commercial use only.** Commercial use, resale, paid access, or ad monetization is strictly prohibited.  
> - **No game files, copyrighted audio/video files, or third-party station logos are hosted in this repository or bundled in public releases.** You may supply your own local logo directory and custom station images inside the Control Center.  
> - This is an independent, unofficial fan-built desktop HUD project and is **not affiliated with, endorsed by, or sponsored by Rockstar Games / Take-Two Interactive, Bilibili, YouTube, or Apple Inc.** All trademarks, brand names, and third-party media belong to their respective owners.  
> - Audio playback relies on user-initiated playback from third-party public web sources (and your own local Apple Music client). Please comply with each platform's Terms of Service and do not use this software to bypass DRM, VIP/paywall restrictions, or perform automated scraping.  
> - If you are a rights holder and believe any metadata or link infringes your rights, please open an [Issue](https://github.com/AutumnRM/GTA6-RADIO/issues) and it will be removed promptly.

---

## Credits & Upstream Reference

This project is a **Windows port and GTA VI HUD edition** inspired by and built upon the original macOS project:

- **Original Project**: [rogeryeoh49-bot/Radio-DIAL](https://github.com/rogeryeoh49-bot/Radio-DIAL) by **Roger Yeoh**
- **License**: [MIT License](LICENSE) (original `Copyright (c) 2026 Roger Yeoh` preserved; bundled `Barlow` and `Punctum` fonts are under SIL OFL; third-party station logos are excluded from git).

The original upstream macOS sources and shared assets remain intact in this repository, while the complete Windows Electron + React + Win32/WinRT native implementation lives in [`windows/`](windows/).

---

## Highlights (Windows Edition)

- **Hold-Alt Full-Screen GTA VI HUD (`Alt + Q`)**: Global low-level Win32 keyboard hook (`hotkey-helper.cs`) lets you hold `Alt`, browse with `←/→` (stations/items), `↑/↓` (categories), `Space` (HUD pages), `Enter` (play/pause/activate), `D` (cycle audio output), `F` (favorite), and release `Alt` to dismiss—without stealing focus from full-screen apps or games.
- **Optical Bokeh + Macro-Edge Chromatic Aberration**: Custom 2-pass WebGL shader capturing the active monitor via Win32 GDI+ (`windows-bridge.cs`) for smooth GTA VI–style defocus with clean text legibility.
- **25 GTA VI Stations + 3 Optional GTA V Classics + Custom Bilibili Stations**:
  - Default **Bilibili DASH pure audio (`audio/mp4`)** direct streaming of full DJ-hosted broadcasts (with automatic signed-URL refresh and CDN failover), plus optional **YouTube** original source switching.
  - Optional GTA V Classics toggle: *Radio Mirror Park*, *Non-Stop-Pop FM*, and *West Coast Classics*.
  - **Custom Stations**: Add any custom station directly in the Control Center by pasting a Bilibili BV ID / video link and selecting your own station cover image (auto-fetches video title if left blank).
  - Searchable bottom-left **Program Guide** with track-level jump and live broadcast clock sync.
- **3-Tier Left Rail**:
  - `VEHICLE`: Native Windows controls (Brightness, Night Light, Caffeine, Lock PC, Audio Output) + custom `.exe/.lnk` quick-launch apps.
  - `RADIO`: Station carousel, favorites pinning, per-station visibility toggles, and optional 16:9 Mini Player / edge spectrum handle.
  - `APPLE MUSIC`: Native WinRT SMTC integration for the Microsoft Store Apple Music app with live cover art, mutual exclusion with GTA radio, and custom playlist tiles.
- **3-Page Bottom-Right Vehicle HUD**:
  - **Device Info**: Customizable brand/model, brand watermark logo (ROG, ASUS, Apple, PC), and configurable `Ownership` badge (`REGISTERED`, `REGISTERED TO ...`, `STOLEN`, `UNKNOWN`, `RENTED`, or custom).
  - **Diagnostics**: Real-time Battery, CPU Load & Temp, NVIDIA NVML GPU Load / VRAM / Temp, and Memory.
  - **Infotainment**: Live WASAPI audio device info, volume bump auto-switch, sample rate, radio status, and one-key output device switching.
- **Desktop Control Center**: Full GUI settings app for audio source, per-station show/hide, hotkey recording, blur/aberration tuning, quick apps, and Apple Music playlists.

---

## Quick Start (Build from Source)

Requires Windows 10/11 (x64), Node.js 20+, and `pnpm`.

```powershell
cd windows
pnpm install
npm run build
npm start
```

Build the Windows installer (`.exe`) and portable executable:

```powershell
cd windows
npm run package
```

See [windows/README.md](windows/README.md) for the full Chinese documentation and keybind reference.

## License

Source code is licensed under the [MIT License](LICENSE).  
Original macOS application & shared metadata: `Copyright (c) 2026 Roger Yeoh` ([rogeryeoh49-bot/Radio-DIAL](https://github.com/rogeryeoh49-bot/Radio-DIAL)).  
Windows port & GTA VI HUD Edition: `Copyright (c) 2026 AutumnRM`.  
Bundled fonts (`Barlow`, `Punctum`) are licensed under the SIL Open Font License (OFL). Third-party media and branding belong to their respective owners.

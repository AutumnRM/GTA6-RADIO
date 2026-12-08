<div align="center">
  <img src="assets/icon.png" width="128" height="128" alt="Radio DIAL VI Icon" />
  <h1>Radio DIAL VI — Windows GTA6 HUD Edition</h1>
  <p>GTA VI 风格 Windows 全屏桌面电台 HUD、Bilibili DASH 纯音频直连广播、系统硬件遥测面板与 Apple Music 原生接管</p>
</div>

> **⚠️ 法律与免责声明（Legal Disclaimer）**  
> - 本项目仅用于**个人桌面 HUD 交互学习与技术研究**，严禁任何形式的商业用途（包括但不限于售卖、收费解锁、广告变现等）。  
> - **本仓库源码及公开 Release 安装包均不包含任何游戏本体文件、音视频文件或第三方版权台标图片**；如需使用自定义台标，请在控制中心「自定义台标目录」或自定义电台功能中自行指定本地图片。  
> - 本项目为独立非官方开源项目，与 **Rockstar Games / Take-Two Interactive、Bilibili（哔哩哔哩）、YouTube、Apple** 均无任何官方关联或背书，所涉名称、商标与视听内容版权均归原权利人所有。  
> - 请遵守各平台《用户协议》及相关法律法规，禁止将本项目用于绕过会员/付费/DRM 保护或批量抓取。如涉及权利或合规问题，请通过 GitHub Issues 反馈，将第一时间配合处理或移除。

> **Upstream & License Attribution**  
> 本项目是基于 [rogeryeoh49-bot/Radio-DIAL](https://github.com/rogeryeoh49-bot/Radio-DIAL)（macOS, MIT License, Copyright © 2026 Roger Yeoh）深度移植并重构的 Windows 版本。详见根目录 [LICENSE](../LICENSE)。

## 核心特性

- **GTA6 实机风全屏 HUD（默认 `Alt + Q`）**：
  - 长按 `Alt` 呼出期间不抢占游戏/前景窗口焦点，支持 `← / →` 切台、`↑ / ↓` 切选单、`Space` 切换右下角面板、`Enter` 播放/暂停、`D` 切换音频输出设备、`F` 收藏置顶，松开 `Alt` 自动收起；也可在设置中切换为「按键切换模式」。
  - **WebGL 双 Pass 光学散景背景 + 仅宏边框色散（Chromatic Aberration）**：还原 GTA VI 实机虚化与边缘色散质感，文字密集区域自动保持干净柔焦。
- **三档分类纵轨（`↑ / ↓`）**：
  - **上档 `VEHICLE`**：5 项 Windows 控车动作（亮度、夜间模式、防休眠、锁屏、切换音频输出）+ 可自由添加任意 `.exe/.lnk` 应用快捷开关。
  - **中档 `RADIO`**：
    - 内置 **25 个 GTA6 完整 DJ 解说广播电台** + 可选开启 **3 个 GTA5 经典电台**（Radio Mirror Park / Non-Stop-Pop FM / West Coast Classics）+ **自定义 B 站 BV 电台**（支持在设置页直接输入任意 BV 号/链接并选择自定义电台封面图片）。
    - 默认采用 **Bilibili DASH 纯音频流（`audio/mp4`）直连播放**，支持签名过期无感自动续签与多 CDN 回退；保留 YouTube 原版源自由切换。
    - 左下角可搜索 **Program Guide 节目单**（按歌名/艺人过滤并点击跳转时间点），可选 16:9 悬浮迷你播放器 / 屏幕边缘动态频谱把手。
  - **下档 `APPLE MUSIC`**：通过 Windows WinRT SMTC 接管本机 Microsoft Store 官方 Apple Music，实时同步专辑封面与曲目，支持自定义歌单磁贴，并与 GTA 电台自动互斥防叠音。
- **右下角 3 页设备 HUD（按 `Space` 循环）**：
  - **Page 1 · Device Information**：自定义品牌/型号/品牌底纹 Logo（内置 ROG 败家之眼等）与可配置 `Ownership` 状态（`REGISTERED` / `REGISTERED TO ...` / `STOLEN` / `UNKNOWN` / `RENTED` / 自定义）。
  - **Page 2 · System Diagnostics**：实时显示 Battery Level、CPU Load & Temp、NVIDIA NVML GPU Load / VRAM / Temp 与 Memory 占用。
  - **Page 3 · Infotainment**：实时 WASAPI 播放设备、音量（变动时自动跳转此页）、采样率、电台状态，并支持一键/快捷键 `D` 切换系统默认音频输出设备。
- **桌面控制中心（Settings App）**：独立设置窗口，支持音源切换、GTA5 经典电台开关、逐台隐藏/显示、快捷键录制、背景模糊与色散微调、应用与歌单管理。

## 快捷键一览

| 按键 | 作用 |
| --- | --- |
| `Alt + Q`（按住 `Alt`） | 呼出全屏 GTA6 HUD，松开 `Alt` 自动关闭 |
| `←` / `→` | 切换电台 / 选项 |
| `↑` / `↓` | 切换左侧三档选单（`VEHICLE` / `RADIO` / `APPLE MUSIC`） |
| `Space` | 切换右下角 3 页设备信息 HUD |
| `Enter` | 播放/暂停电台、执行控车动作或启动应用/歌单 |
| `F` | 收藏 / 取消收藏当前电台（置顶并锚定光标） |
| `D` | 一键切换 Windows 默认音频输出设备 |
| `[` / `]` | Apple Music 上一曲 / 下一曲 |

## 从源码构建与运行

环境要求：Windows 10/11 (x64)、Node.js 20+、pnpm、内置 .NET Framework 4.x `csc.exe`（Windows 自带）。

```powershell
cd windows
pnpm install
npm run build
npm start            # 启动控制中心与系统托盘（按住 Alt+Q 唤出 HUD）
```

打包 Windows 安装包与便携版：

```powershell
npm run package
```

> **台标说明**：出于版权合规，仓库源码不包含第三方游戏电台台标图片。打包/运行时可将台标放入 `windows/logos/`（或在控制中心设置「自定义台标目录」）；未放置时会自动渲染高质量渐变文字台标。

<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=true&vCenter=true&width=1000&height=80&lines=macOS+%E7%BD%91%E7%BB%9C%E6%94%B6%E9%9F%B3%E6%9C%BA" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="52.3%" align="bottom" alt="VI radio 的电台列表，包含 Self Radio" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="47.1%" align="bottom" alt="显示专辑封面的 Cover Flow" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="48%" align="top" alt="银色 FR-01 Receiver 主题" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="51.4%" align="top" alt="Radio DIAL 电台浏览器和音频可视化" /></a>
</div>

<div align="center"><a href="README.md">English</a> · <strong>简体中文</strong></div>

<h1 align="center">Radio DIAL</h1>
<p align="center">免费开源的 macOS 网络电台播放器，支持全球直播电台、播客和 On Demand。</p>
<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest">下载 macOS 版</a> · <a href="docs/USER_GUIDE.md#中文">使用指南</a> · <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases">历史版本</a></p>

## 功能

- **收听**：全球直播电台、播客和 On Demand。
- **浏览**：VI Radio 切台、Cover Flow 封面浏览和 FR-01 Receiver 主题。
- **Self Radio**：跟随其他应用的音频，显示音乐和 Spotify 的曲目信息与封面。
- **播放工具**：均衡器、录音和睡眠定时。

## 安装

适用于 macOS 14 及以上，支持 Apple 芯片和 Intel。

```sh
curl -fsSL https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest/download/install.sh | /bin/bash
```

应用安装在 `~/Applications`。如有需要，脚本会下载 FFmpeg。也可从 [GitHub Releases](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest) 下载 ZIP。应用未经 Apple 公证，首次打开可能出现系统提示。

## 快速上手

1. 打开 Radio DIAL，搜索并选择电台即可播放。
2. 右键点击电台，将它加入收藏。
3. 按住 **⌥Q** 打开 VI Radio，在当前应用中浏览电台。

## v2.3.6 更新

- **VI Radio 内的 On Demand 节目表**：点击左侧入口或短暂停留即可展开。松开快捷键后仍保持打开，可按歌名或艺人搜索。
- **切台更流畅**：修复快速切台时封面列表出现空隙的问题。没有电台播放时，30 秒内重新打开 VI Radio 会保留上次的 On Demand 选择。
- **迷你播放器优化**：改进停靠模式的播放图标和加载指示；展开模式默认完全不透明，VI Radio 视频和停靠视频采用固定透明度。
- **切台反馈**：提高 VI Radio 电台选择提示音的音量。

查看 [v2.3.6 发布说明](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/tag/v2.3.6)。

## VI Radio

按住 **⌥Q** 打开，左右键切台，上下键切换类别，**W** 切换 HUD 页面。[VI Radio 指南](docs/VI_RADIO.md#中文)

<p align="center"><a href="assets/screenshots/vi-radio-hud.webp"><img src="assets/screenshots/vi-radio-hud.webp" width="100%" alt="VI radio 全屏电台选择器与 HUD"></a></p>

![VI radio 键盘操作：Option + Q 打开选择器，反引号、Tab 和左右方向键切换电台，W 循环切换 HUD 页面，上下方向键切换类别。](assets/keyboard-controls.svg)

## 文档与许可

未保存过偏好时，使用统计分享默认开启。可在 **设置 → 隐私** 关闭，升级会保留你的关闭设置。[隐私说明](docs/PRIVACY.md#中文)

[源码构建](docs/BUILD.md#中文) · [发布流程](docs/RELEASING.md#中文) · [Self Radio 实现](SELF_RADIO.md) · [反馈问题](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

源码采用 [MIT 许可](LICENSE)。[Barlow](Resources/Barlow-OFL.txt) 和 [Punctum](Resources/Punctum-OFL.txt) 字体采用 SIL OFL。第三方媒体和品牌权利归各自所有者。

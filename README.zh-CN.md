<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=false&vCenter=true&width=1000&height=80&lines=macOS+%E7%BD%91%E7%BB%9C%E6%94%B6%E9%9F%B3%E6%9C%BA" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="49.5%" align="bottom" alt="VI radio 的电台列表，包含 Self Radio" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="49.5%" align="bottom" alt="显示专辑封面的 Cover Flow" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="49.5%" align="top" alt="银色 FR-01 Receiver 主题" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="49.5%" align="top" alt="Radio DIAL 电台浏览器和音频可视化" /></a>
</div>

<div align="center"><a href="README.md">English</a> · <strong>简体中文</strong></div>

# Radio DIAL

我想要的是一款真正有收音机感觉的播放器，而不是又一个订阅服务。于是我做了 Radio DIAL：一款免费、开源的 macOS 网络电台播放器，将全球电台、复古界面和现代音频功能结合在一起。

**无需订阅，没有付费墙，只有电台。**

<p align="center">
  <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/rogeryeoh49-bot/Radio-DIAL?style=flat-square&amp;label=release"></a>
  <img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-555555?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-3DA65B?style=flat-square"></a>
  <img alt="Free" src="https://img.shields.io/badge/price-free-3DA65B?style=flat-square">
</p>

<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Download for macOS" src="https://img.shields.io/badge/DOWNLOAD%20FOR%20macOS-24292f?style=for-the-badge&amp;logo=apple&amp;logoColor=white"></a></p>

<p align="center">Apple 芯片与 Intel · macOS 14 或更新版本</p>

[安装](#在-mac-上安装) · [使用教程](#使用-radio-dial) · [VI radio](#vi-radio-电台选择器) · [隐私](#隐私) · [所有版本](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases)

## 核心功能

| 功能 | 介绍 |
| --- | --- |
| **全球电台与播客** | 探索世界各地的网络电台和播客，支持收藏与播放列表。 |
| **VI radio** | GTA 风格的全屏电台选择器，支持全局快捷键与触控板反馈。 |
| **FR-01 Receiver** | 复古 AM/FM 调谐界面、美国城市选择及收藏预设。 |
| **Cover Flow** | 以封面浏览方式展示电台标志和专辑封面。 |
| **Self Radio** | 跟随其他应用播放的音乐，并在支持时显示曲目信息和封面。 |
| **录音与定时任务** | 支持 MP3、WAV、FLAC、Ogg 录音、定时录制、闹钟和睡眠定时。 |
| **音频与音乐探索** | 均衡器预设、实时音频可视化、歌曲与歌词识别，以及可选的 Last.fm 和 Discord 集成。 |

## v2.2.2 更新内容

- **设置：** 新增侧边栏，更容易找到播放、Self Radio、网络、隐私和快捷键设置。可以直接在「播放器」（Player）设置里预览主题。
- **Cover Flow：** 透明电台标志保留原有透明度，右上角菜单改为单个省略号图标。
- **程序坞图标：** 在 macOS 26 及以上版本，浅色和深色图标会跟随系统外观自动切换，即使 Radio DIAL 已退出。
- **使用统计：** 在「设置 → 隐私」管理是否分享统计数据。新安装默认开启分享，升级会沿用原有设置。

[查看完整的 2.2.2 发布说明](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/tag/v2.2.2) · [所有版本](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases)

## 在 Mac 上安装

在 macOS 14 或更新版本的「终端」中粘贴下面的命令。搭载 Apple 芯片和 Intel 处理器的 Mac 均可使用。

```sh
curl -fsSL https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest/download/install.sh | /bin/bash
```

安装程序会把 Radio DIAL 放在 `~/Applications`，并在播放需要时下载[独立的 FFmpeg 解码器](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1)。可以从该文件夹打开应用，或运行 `open "$HOME/Applications/Radio Dial.app"`。也可以[下载应用 ZIP](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest)，自行准备 FFmpeg。应用在本地签名，尚未通过 Apple 公证。

### 如果 macOS 阻止打开应用

由于 Radio DIAL 尚未通过 Apple 公证，首次启动时 macOS 可能会显示安全警告。如果你从本仓库下载了 Radio DIAL 并希望打开它，可以运行：

```sh
xattr -dr com.apple.quarantine "$HOME/Applications/Radio Dial.app"
```

这条命令会移除这一份应用的 macOS 隔离属性。如果应用装在其他位置，请换成 `Radio Dial.app` 的实际路径，然后再次打开应用。

## 使用 Radio DIAL

- 选择电台即可播放；右键可测试音频流、收藏或下载播客。
- 录音按钮支持选择格式，并在有曲目信息时按曲目分段。
- 右上角菜单提供睡眠定时器、定时任务、播放列表和设置。
- 在「设置 → 播放器」预览主题与均衡器预设；音频流监视器位于「网络」。
- 在「设置 → 快捷键」修改播放、录音、音量、静音和迷你播放器按键，也可恢复默认设置。
- 定时任务需保持应用运行及 Mac 唤醒，应用无法唤醒睡眠中的 Mac。
- 设置和已下载的播客保存在 `~/Library/Application Support/Radio Dial`，默认录音目录为 `~/Music/Radio Dial`。

### VI radio 电台选择器

在不离开当前应用的情况下，体验 GTA 风格的电台切换。

![VI radio 键盘操作：Option + Q 打开选择器，反引号、Tab 和左右方向键切换电台，W 循环切换 HUD 页面，上下方向键切换类别。](assets/keyboard-controls.svg)

> 图中展示了即将推出的 HUD 操作方式。目前发布的版本中，W 尚未用于 HUD 页面切换，上下方向键仍用于切换电台。

在任何应用中按住全局快捷键即可打开选择器。默认按住模式下，切台立即播放，松开快捷键即关闭界面。收藏电台置顶并显示金色星标，切台伴有提示音与触控板反馈。

在「设置 → VI radio」中可以自定义全局快捷键和导航键，选择按键切换模式，或使用空格、回车及点击标志确认播放。Shift + Tab 也可向后浏览。确认模式下，未确认便关闭界面会保留原播放状态。Turn Off 会暂停播放并关闭选择器。

原生快捷键无需辅助功能或输入监控权限，也可以从视图菜单或主题设置打开 VI radio。全屏与桌面空间支持取决于 macOS 系统限制。

[更多 VI radio 导航及背景说明](docs/VI_RADIO.md#中文)

### Self Radio

在「设置 → Self Radio」开启后，即可跟随其他应用播放的音频。音乐和 Spotify 可提供曲目信息及封面。系统音频检测需要 macOS 14.2 或更新版本及系统音频录制权限，部分播放器也需要自动化权限。参见 [实现与限制](SELF_RADIO.md)。

### 入门引导

交互式引导介绍电台搜索、主题、Cover Flow 和 VI radio 操作。可通过 Help → Getting Started… 或 Settings → General → Getting Started… 重新查看。

## 隐私

新安装默认启用使用统计分享，升级沿用原有偏好。可在「设置 → 隐私」关闭。详情见 [隐私与使用统计](docs/PRIVACY.md#中文)。

## 开发与贡献

欢迎贡献主题、改进文档或反馈问题。报告播放问题时，请附上 macOS 和 Radio DIAL 版本、电台及复现步骤，不要公开私有音频流地址或凭据。

- [源码构建](docs/BUILD.md#中文)
- [版本发布流程](docs/RELEASING.md#中文)
- [VI radio 操作与实现](docs/VI_RADIO.md#中文)
- [Self Radio 实现](SELF_RADIO.md)
- [反馈问题](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

联系邮箱：[rogeryeoh49@gmail.com](mailto:rogeryeoh49@gmail.com)。

## 许可证

Radio DIAL 的原创源代码采用 [MIT 许可证](LICENSE)。

随应用附带的 [Barlow](Resources/Barlow-OFL.txt) 和 [Punctum](Resources/Punctum-OFL.txt) 字体分别依照各自的 SIL 开源字体许可证分发。第三方媒体和品牌标识的权利归各自权利人所有。

<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=true&vCenter=true&width=1000&height=80&lines=macOS+%E7%BD%91%E7%BB%9C%E6%94%B6%E9%9F%B3%E6%9C%BA" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="49.5%" align="bottom" alt="VI radio 的电台列表，包含 Self Radio" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="49.5%" align="bottom" alt="显示专辑封面的 Cover Flow" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="49.5%" align="top" alt="银色 FR-01 Receiver 主题" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="49.5%" align="top" alt="Radio DIAL 电台浏览器和音频可视化" /></a>
</div>

<div align="center"><a href="README.md">English</a> · <strong>简体中文</strong></div>

<h1 align="center">Radio DIAL</h1>
<p align="center">免费开源的 macOS 网络电台播放器。复古界面，现代音频体验。</p>
<h2 align="center">无需订阅，没有付费墙，只有电台。</h2>

<p align="center">
  <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/rogeryeoh49-bot/Radio-DIAL?style=flat-square&amp;label=release"></a>
  <img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-555555?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-3DA65B?style=flat-square"></a>
  <img alt="Free" src="https://img.shields.io/badge/price-free-3DA65B?style=flat-square">
</p>

<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="下载 macOS 版" src="https://img.shields.io/badge/DOWNLOAD%20FOR%20macOS-24292f?style=for-the-badge&amp;logo=apple&amp;logoColor=white"></a></p>

<p align="center"><sub>Apple 芯片与 Intel · macOS 14+</sub></p>

<p align="center"><a href="#在-mac-上安装">安装</a> · <a href="#vi-radio">VI radio</a> · <a href="docs/USER_GUIDE.md#中文">使用教程</a> · <a href="#隐私">隐私</a> · <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases">历史版本</a></p>

<h2 align="center">核心功能</h2>

<table>
  <tr>
    <td align="center" width="33%"><strong>全球电台与播客</strong><br>收藏、播放列表</td>
    <td align="center" width="33%"><strong>VI radio</strong><br>GTA 风格全局切台</td>
    <td align="center" width="33%"><strong>FR-01 &amp; Cover Flow</strong><br>复古调谐与封面浏览</td>
  </tr>
  <tr>
    <td align="center" width="33%"><strong>Self Radio</strong><br>跟随其他应用播放</td>
    <td align="center" width="33%"><strong>录音与定时</strong><br>多格式录音、闹钟、睡眠定时</td>
    <td align="center" width="33%"><strong>音频与识别</strong><br>均衡器、可视化、歌曲与歌词</td>
  </tr>
</table>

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

<h2 align="center">VI radio</h2>

<p align="center"><strong>不离开当前应用，自由切换电台。</strong></p>

<p align="center"><a href="assets/screenshots/vi-radio-hud.webp"><img src="assets/screenshots/vi-radio-hud.webp" width="100%" alt="VI radio 全屏电台选择器与 HUD 开发预览"></a><br><sub>新版 VI radio HUD 开发预览</sub></p>

![VI radio 键盘操作：Option + Q 打开选择器，反引号、Tab 和左右方向键切换电台，W 循环切换 HUD 页面，上下方向键切换类别。](assets/keyboard-controls.svg)

> 图中展示了即将推出的 HUD 操作方式。目前发布的版本中，W 尚未用于 HUD 页面切换，上下方向键仍用于切换电台。

默认按住快捷键打开，松开关闭；在设置中可更换按键与播放模式。

<p align="center"><a href="docs/VI_RADIO.md#中文">完整 VI radio 教程</a> · <a href="docs/USER_GUIDE.md#中文">所有使用教程</a></p>

## 隐私

新安装默认启用使用统计分享，升级沿用原有偏好。可在「设置 → 隐私」关闭。详情见 [隐私与使用统计](docs/PRIVACY.md#中文)。

## 开发与贡献

[源码构建](docs/BUILD.md#中文) · [发布流程](docs/RELEASING.md#中文) · [Self Radio 实现](SELF_RADIO.md) · [反馈问题](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

欢迎贡献主题、文档和代码。反馈播放问题时，请附版本、电台及复现步骤，避免公开私有地址或凭据。

## 许可证

Radio DIAL 的原创源代码采用 [MIT 许可证](LICENSE)。

随应用附带的 [Barlow](Resources/Barlow-OFL.txt) 和 [Punctum](Resources/Punctum-OFL.txt) 字体分别依照各自的 SIL 开源字体许可证分发。第三方媒体和品牌标识的权利归各自权利人所有。

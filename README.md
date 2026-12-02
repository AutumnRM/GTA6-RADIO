<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=true&vCenter=true&width=1000&height=80&lines=BEST+RADIO+player+on+macOS" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="49.5%" align="bottom" alt="VI radio with Self Radio in the station carousel" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="49.5%" align="bottom" alt="Cover Flow with album artwork" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="49.5%" align="top" alt="FR-01 Receiver in the silver theme" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="49.5%" align="top" alt="Radio DIAL station browser and visualizer" /></a>
</div>

<div align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></div>

<h1 align="center">Radio DIAL</h1>
<p align="center">A free, open-source macOS radio player. Worldwide stations, nostalgic interfaces, modern audio.</p>
<h2 align="center">No subscriptions. No paywalls. Just radio.</h2>

<p align="center">
  <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/rogeryeoh49-bot/Radio-DIAL?style=flat-square&amp;label=release"></a>
  <img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-555555?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-3DA65B?style=flat-square"></a>
  <img alt="Free" src="https://img.shields.io/badge/price-free-3DA65B?style=flat-square">
</p>

<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Download for macOS" src="https://img.shields.io/badge/DOWNLOAD%20FOR%20macOS-24292f?style=for-the-badge&amp;logo=apple&amp;logoColor=white"></a></p>

<p align="center"><sub>Apple Silicon &amp; Intel · macOS 14+</sub></p>

<p align="center"><a href="#install-on-mac">Install</a> · <a href="#vi-radio">VI radio</a> · <a href="docs/USER_GUIDE.md">User guide</a> · <a href="#privacy">Privacy</a> · <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases">Releases</a></p>

<h2 align="center">Features</h2>

<table>
  <tr>
    <td align="center" width="33%"><strong>Worldwide radio &amp; podcasts</strong><br>Favorites and playlists</td>
    <td align="center" width="33%"><strong>VI radio</strong><br>GTA-inspired global selector</td>
    <td align="center" width="33%"><strong>FR-01 &amp; Cover Flow</strong><br>Retro tuning and artwork</td>
  </tr>
  <tr>
    <td align="center" width="33%"><strong>Self Radio</strong><br>Follow audio from other apps</td>
    <td align="center" width="33%"><strong>Recording &amp; scheduling</strong><br>Recording, alarms and sleep timer</td>
    <td align="center" width="33%"><strong>Audio &amp; discovery</strong><br>EQ, visualizers, songs and lyrics</td>
  </tr>
</table>

## What’s new in v2.2.2

- **Settings:** A sidebar makes playback, Self Radio, network, privacy and shortcut settings easier to find. Themes are previewed inline under Player.
- **Cover Flow:** Transparent station logos keep their original transparency, and the top-right menu uses a single ellipsis.
- **Dock icon:** Light and dark artwork follow automatic icon appearance on macOS 26 and later, including when Radio DIAL is closed.
- **Usage statistics:** Manage sharing in Settings → Privacy. New installations start with sharing enabled, and existing preferences carry over.

[Read the full 2.2.2 release notes](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/tag/v2.2.2) · [All releases](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases)

## Install on Mac

Paste this line into Terminal on macOS 14 or later. It works on Apple silicon and Intel Macs.

```sh
curl -fsSL https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest/download/install.sh | /bin/bash
```

The installer puts Radio DIAL in `~/Applications` and downloads a [standalone FFmpeg decoder](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) if needed for playback. Open it from that folder or run `open "$HOME/Applications/Radio Dial.app"`. You can also [download the app ZIP](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest) and provide your own FFmpeg. The app is locally signed and has not been notarized by Apple.

### If macOS blocks the app

Radio DIAL is not notarized by Apple, so macOS may show a security warning on first launch. If you downloaded Radio DIAL from this repository and want to open it, run:

```sh
xattr -dr com.apple.quarantine "$HOME/Applications/Radio Dial.app"
```

This removes macOS’s quarantine attribute from that copy of the app. If you installed it somewhere else, replace the path with the location of your Radio Dial.app. Then open the app again.

<h2 align="center">VI radio</h2>

<p align="center"><strong>Switch stations without leaving your current app.</strong></p>

<p align="center"><a href="assets/screenshots/vi-radio-hud.webp"><img src="assets/screenshots/vi-radio-hud.webp" width="100%" alt="VI radio full-screen selector with upcoming HUD"></a><br><sub>Upcoming VI radio HUD · development preview</sub></p>

![VI radio keyboard controls: Option + Q opens the selector; grave, Tab and left/right arrows browse stations; W cycles HUD pages; up/down arrows switch categories.](assets/keyboard-controls.svg)

> The diagram previews the upcoming HUD controls. In the current release, W is not assigned to HUD navigation and the up/down arrows also browse stations.

Hold the shortcut to open; release to close. Customize keys and playback modes in Settings.

<p align="center"><a href="docs/VI_RADIO.md">Full VI radio guide</a> · <a href="docs/USER_GUIDE.md">All user guides</a></p>

## Privacy

Usage statistics sharing is enabled by default for new installations; existing preferences carry over. Manage it in **Settings → Privacy**. See [Privacy & usage statistics](docs/PRIVACY.md) for details about the data sent and how to disable sharing.

## Development & contributing

[Build from source](docs/BUILD.md) · [Release process](docs/RELEASING.md) · [Self Radio implementation](SELF_RADIO.md) · [Report an issue](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

Themes, docs and code contributions are welcome. For playback issues, include the Radio DIAL and macOS versions, station name, reproduction steps, and whether other stations are affected; avoid sharing private URLs or credentials.

## License

Radio DIAL's original source code is available under the [MIT License](LICENSE).

The bundled [Barlow](Resources/Barlow-OFL.txt) and [Punctum](Resources/Punctum-OFL.txt) fonts are distributed under their respective SIL Open Font Licenses. Third-party media and branding are subject to their respective rights.

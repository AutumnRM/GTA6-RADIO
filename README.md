<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=false&vCenter=true&width=1000&height=80&lines=BEST+RADIO+player+on+macOS" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="49.5%" align="bottom" alt="VI radio with Self Radio in the station carousel" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="49.5%" align="bottom" alt="Cover Flow with album artwork" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="49.5%" align="top" alt="FR-01 Receiver in the silver theme" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="49.5%" align="top" alt="Radio DIAL station browser and visualizer" /></a>
</div>

<div align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></div>

# Radio DIAL

I wanted a radio player that felt like a radio, not another subscription service. So I built Radio DIAL: a free, open-source macOS radio player that brings together worldwide internet radio, nostalgic interfaces, and modern audio features.

**No subscriptions. No paywalls. Just radio.**

<p align="center">
  <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/rogeryeoh49-bot/Radio-DIAL?style=flat-square&amp;label=release"></a>
  <img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-555555?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-3DA65B?style=flat-square"></a>
  <img alt="Free" src="https://img.shields.io/badge/price-free-3DA65B?style=flat-square">
</p>

<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest"><img alt="Download for macOS" src="https://img.shields.io/badge/DOWNLOAD%20FOR%20macOS-24292f?style=for-the-badge&amp;logo=apple&amp;logoColor=white"></a></p>

<p align="center">Apple Silicon &amp; Intel · macOS 14 or later</p>

[Install](#install-on-mac) · [User guide](#using-radio-dial) · [VI radio](#vi-radio-selector) · [Privacy](#privacy) · [All releases](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases)

## Features

| Feature | What it does |
| --- | --- |
| **Worldwide radio & podcasts** | Explore internet radio stations and podcasts around the world, with favorites and playlists. |
| **VI radio** | A GTA-inspired full-screen radio selector with global shortcuts and trackpad feedback. |
| **FR-01 Receiver** | Retro AM/FM-style tuning, US city selection, and favorite presets. |
| **Cover Flow** | Browse station and album artwork in a visual carousel. |
| **Self Radio** | Follow music playing in other apps, with supported metadata and artwork. |
| **Recording & scheduling** | Record in MP3, WAV, FLAC or Ogg; schedule recordings and set alarms or sleep timers. |
| **Audio & discovery** | Equalizer presets, live audio visualizers, song and lyrics identification, and optional Last.fm and Discord integration. |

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

## Using Radio DIAL

- Select a station to play it. Right-click for stream tests, favorites, podcast downloads and other actions.
- Use the record button to choose a format and optional track-based splitting when metadata is available.
- Open the top-right menu for the sleep timer, schedules, playlists and Settings.
- In **Settings → Player**, preview themes and choose equalizer presets. Stream Monitor is under Network.
- In **Settings → Shortcuts**, customize playback, recording, volume, mute and mini-player keys, or restore defaults.
- Keep the app running and your Mac awake for scheduled actions. Radio DIAL does not wake a sleeping Mac.
- Settings and downloaded podcasts are stored in `~/Library/Application Support/Radio Dial`; recordings default to `~/Music/Radio Dial`.

### VI radio selector

A GTA-inspired way to browse radio without leaving your current app.

![VI radio keyboard controls: Option + Q opens the selector; grave, Tab and left/right arrows browse stations; W cycles HUD pages; up/down arrows switch categories.](assets/keyboard-controls.svg)

> The diagram previews the upcoming HUD controls. In the current release, W is not assigned to HUD navigation and the up/down arrows also browse stations.

Hold the global shortcut from any app to open the selector. In default hold mode, browsing plays the selected station immediately and releasing the shortcut closes the overlay. Favorites appear first with a gold star, and station changes give audible and trackpad feedback.

**Settings → VI radio** lets you customize the global shortcut and navigation keys, use press-to-toggle mode, or require confirmation with Space, Return or a logo click. Shift-Tab also browses backward. In confirmation mode, closing without confirming preserves playback. Turn Off pauses playback and closes the selector.

The native shortcut does not require Accessibility or Input Monitoring permission. You can also open VI radio from View or Themes. Full-screen and Spaces support is subject to macOS restrictions.

[More about VI radio navigation and background](docs/VI_RADIO.md)

### Self Radio

Enable **Settings → Self Radio** to follow audio from other apps. Music and Spotify can provide track information and artwork. System audio detection requires macOS 14.2+ and System Audio Recording permission; supported players may also request Automation access. See [implementation and limitations](SELF_RADIO.md).

### Getting started

The interactive tour introduces station search, themes, Cover Flow and VI radio controls. Replay it via **Help → Getting Started…** or **Settings → General → Getting Started…**.

## Privacy

Usage statistics sharing is enabled by default for new installations; existing preferences carry over. Manage it in **Settings → Privacy**. See [Privacy & usage statistics](docs/PRIVACY.md) for details about the data sent and how to disable sharing.

## Development & contributing

Contributions, especially new themes, documentation improvements and bug reports, are welcome. Include your macOS and Radio DIAL versions, the affected station and reproduction steps when reporting playback issues. Avoid sharing private stream URLs or credentials.

- [Build from source](docs/BUILD.md)
- [Release process](docs/RELEASING.md)
- [VI radio implementation and controls](docs/VI_RADIO.md)
- [Self Radio implementation](SELF_RADIO.md)
- [Report an issue](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

Contact: [rogeryeoh49@gmail.com](mailto:rogeryeoh49@gmail.com).

## License

Radio DIAL's original source code is available under the [MIT License](LICENSE).

The bundled [Barlow](Resources/Barlow-OFL.txt) and [Punctum](Resources/Punctum-OFL.txt) fonts are distributed under their respective SIL Open Font Licenses. Third-party media and branding are subject to their respective rights.

<div align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=VT323&size=70&duration=5000&pause=8000&color=39FF14&background=000000&center=true&vCenter=true&width=1000&height=80&lines=BEST+RADIO+player+on+macOS" />
</div>

<div align="center">
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/02.jpg"><img src="assets/screenshots/02.jpg" width="52.3%" align="bottom" alt="VI radio with Self Radio in the station carousel" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/03.jpg"><img src="assets/screenshots/03.jpg" width="47.1%" align="bottom" alt="Cover Flow with album artwork" /></a><br>
  <a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/04.jpg"><img src="assets/screenshots/04.jpg" width="48%" align="top" alt="FR-01 Receiver in the silver theme" /></a>&thinsp;<a href="https://raw.githubusercontent.com/rogeryeoh49-bot/Radio-DIAL/main/assets/screenshots/05.jpg"><img src="assets/screenshots/05.jpg" width="51.4%" align="top" alt="Radio DIAL station browser and visualizer" /></a>
</div>

<div align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></div>

<h1 align="center">Radio DIAL</h1>
<p align="center">A free, open-source player for worldwide live radio, podcasts, and On Demand on macOS.</p>
<p align="center"><a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest">Download for macOS</a> · <a href="docs/USER_GUIDE.md">User guide</a> · <a href="https://github.com/rogeryeoh49-bot/Radio-DIAL/releases">Releases</a></p>

## Features

- **Listen:** worldwide live radio, podcasts, and On Demand.
- **Browse:** VI Radio station switching, Cover Flow, and the FR-01 Receiver theme.
- **Self Radio:** follow audio from other apps, with track info and artwork from Music and Spotify.
- **Playback tools:** EQ, recording, and a sleep timer.

## Install

Requires macOS 14 or later on Apple silicon or Intel.

```sh
curl -fsSL https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest/download/install.sh | /bin/bash
```

The installer puts Radio DIAL in `~/Applications` and fetches FFmpeg if needed. The ZIP is also available on [GitHub Releases](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/latest). The app is not notarized by Apple, so macOS may prompt on first launch.

## Quick start

1. Open Radio DIAL, search for a station, and select it to play.
2. Right-click a station to add it to favorites.
3. Hold **⌥Q** to open VI Radio and browse stations without leaving your current app.

## What’s new in v2.3.6

- **On Demand schedules in VI Radio.** Click or briefly hover at the left side to open the program schedule. It stays open after you release the shortcut, and you can search by song or artist.
- **Smoother station switching.** Fixed gaps in the artwork row during rapid switching. When no station is playing, reopening VI Radio within 30 seconds keeps the last On Demand selection.
- **Mini-player refinements.** Improved the docked playback icon and loading indicator. The expanded mini player now defaults to full opacity, with fixed opacity values for VI Radio and docked video.
- **Clearer selection feedback.** Raised the VI Radio station selection sound.

See the [v2.3.6 release notes](https://github.com/rogeryeoh49-bot/Radio-DIAL/releases/tag/v2.3.6).

## VI Radio

Hold **⌥Q** to open. Use **← / →** for stations, **↑ / ↓** for categories, and **W** for HUD pages. [VI Radio guide](docs/VI_RADIO.md)

<p align="center"><a href="assets/screenshots/vi-radio-hud.webp"><img src="assets/screenshots/vi-radio-hud.webp" width="100%" alt="VI radio full-screen selector with HUD"></a></p>

![VI radio keyboard controls: Option + Q opens the selector; grave, Tab and left/right arrows browse stations; W cycles HUD pages; up/down arrows switch categories.](assets/keyboard-controls.svg)

## Docs and license

Usage sharing defaults to on when no preference exists. Turn it off in **Settings → Privacy**. An explicit off setting carries over on upgrade. [Privacy details](docs/PRIVACY.md)

[Build from source](docs/BUILD.md) · [Release process](docs/RELEASING.md) · [Self Radio implementation](SELF_RADIO.md) · [Report an issue](https://github.com/rogeryeoh49-bot/Radio-DIAL/issues)

Source code is under the [MIT License](LICENSE). The bundled [Barlow](Resources/Barlow-OFL.txt) and [Punctum](Resources/Punctum-OFL.txt) fonts use the SIL OFL. Third-party media and branding retain their respective rights.

# Privacy & usage statistics

[Back to README](../README.md) · [中文](#中文)

Usage statistics sharing defaults to on when no preference has been saved. An explicit off setting carries over on upgrade. Turn sharing off in **Settings → Privacy**.

When sharing is enabled and a statistics endpoint is configured, the client sends a randomly generated installation UUID and the app version to the configured endpoint over HTTPS. The client reports app opening and periodic presence (normally once per minute after successful acknowledgement), and reports the first successful playback once per installation. Failed reports may be retried. Disabling sharing cancels the activity reporting task and any pending playback report. The report payload does not include station names, track titles, audio, or account details. The installation ID is stored locally for reuse. Network servers may receive ordinary connection metadata such as IP addresses; this document describes the client implementation, not a guarantee about server-side logging or retention.

Self Radio is optional and may require system audio recording or Automation permission. See [Self Radio implementation and limitations](../SELF_RADIO.md).

## 中文

[返回 README](../README.zh-CN.md)

未保存过偏好时默认启用使用统计分享。升级会保留你已明确关闭的设置。可在「设置 → 隐私」关闭。

开启分享且配置统计端点时，客户端通过 HTTPS 发送随机生成的安装 UUID 和应用版本，报告应用启动及定期在线状态（成功确认后通常每分钟一次），并在每个安装实例首次成功播放时发送一次播放报告。失败报告可能重试。关闭分享会取消在线状态报告及尚未完成的播放报告。报告正文不包含电台名称、歌曲名称、音频或账号详情。安装 ID 保存在本地以便重复使用。网络服务器可能收到 IP 地址等常规连接元数据；本文说明客户端实现，不对服务器日志或保存期限作出保证。

Self Radio 为可选功能，可能需要系统音频录制或自动化权限。参见 [Self Radio 的实现与限制](../SELF_RADIO.md)。

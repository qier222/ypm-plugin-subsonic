# Subsonic for YesPlayMusic

[English](README.md) · 简体中文

[YesPlayMusic](https://github.com/qier222/YesPlayMusic) 3.0 官方 Subsonic 音乐源插件，支持 Navidrome、Gonic、Airsonic(-Advanced)、Ampache 等兼容 Subsonic / OpenSubsonic 协议的服务器。

## 安装

- **方式一（推荐）**：打开 YesPlayMusic → **设置 → 插件 → 官方插件**，找到 **Subsonic** 点击安装。
- **方式二**：打开 **设置 → 插件 → 安装插件**，粘贴 `github.com/qier222/ypm-plugin-subsonic`。

## 配置

1. 在 **设置 → 插件 → Subsonic → ⋯ → 插件设置…** 中填写：
   - **服务器地址**：例如 `http://127.0.0.1:4533`
   - **用户名** 和 **密码**
   - **用明文密码登录**：仅在服务器不支持令牌登录（如接了 LDAP）时开启，并请只在 HTTPS 下使用
2. 在「音乐来源」里切换到 **Subsonic** 即可使用。

## 功能

- 搜索歌曲、专辑、艺人及个人歌单
- 专辑、艺人、歌单详情页，支持创建、重命名、删除歌单以及增删歌曲
- 星标同步为喜欢歌曲、收藏专辑、关注艺人
- 原码直出（高音质 / 无损）或 192 kbps MP3 转码（标准音质），自动上报播放记录
- 歌词支持（优先使用 OpenSubsonic 逐行同步歌词，回退普通歌词）
- 多语言界面支持
- 可在插件设置中自定义服务端转码格式和最大比特率

## 协议

[MIT](LICENSE)

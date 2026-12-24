# Subsonic for YesPlayMusic

English · [简体中文](README.zh-CN.md)

Official Subsonic music source plugin for [YesPlayMusic](https://github.com/qier222/YesPlayMusic) 3.0. Works with Navidrome, Gonic, Airsonic(-Advanced), Ampache, and other Subsonic / OpenSubsonic compatible servers.

## Installation

- **Option 1 (Recommended)**: Open YesPlayMusic → **Settings → Plugins → Official Plugins**, then install **Subsonic**.
- **Option 2**: Open **Settings → Plugins → Install Plugin** and paste `github.com/qier222/ypm-plugin-subsonic`.

## Configuration

1. Open **Settings → Plugins → Subsonic → ⋯ → Plugin Settings…** and fill in:
   - **Server address**: e.g. `http://127.0.0.1:4533`
   - **Username** and **Password**
   - **Sign in with plain password**: enable only for servers that do not support token auth (e.g. LDAP), and use HTTPS only
2. Switch the active music source to **Subsonic**.

## Features

- Search tracks, albums, artists, and playlists
- Album, artist, and playlist pages with playlist creation, renaming, deletion, and track management
- Starred tracks, albums, and artists synced as liked songs, saved albums, and followed artists
- Direct playback (High / Lossless) or 192 kbps MP3 transcoding (Standard), with scrobbling
- Lyrics (OpenSubsonic timed lyrics when supported, falling back to plain lyrics)
- Multi-language support
- Customize the server-side transcoding format and maximum bitrate in Plugin Settings

## License

[MIT](LICENSE)

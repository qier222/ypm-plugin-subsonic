// Subsonic for YesPlayMusic: any server speaking the Subsonic API (Navidrome,
// Gonic, Airsonic, Ampache, Jellyfin with its Subsonic plugin…), with the
// OpenSubsonic extensions where the server has them.
//
// The server address, user name and password come from the plugin's settings.
// Requests sign in with a salted token, md5(password + salt), as the API asks,
// unless the user turns on plain passwords for servers that can't do tokens.

const t = host.t;
const api = "1.16.1";
const client = "YesPlayMusic";
const page = 30;

function fail(code, message) {
  const e = new Error(message || code);
  e.code = code;
  return e;
}

// ── Talking to the server ──

function server() {
  const s = String(host.setting("server") || "").trim().replace(/\/+$/, "");
  if (!s || !host.setting("username")) {
    throw fail("setup", t("Fill in the server address, user name and password in the plugin's settings"));
  }
  return /^https?:\/\//i.test(s) ? s : `http://${s}`;
}

function salt() {
  let s = "";
  for (let i = 0; i < 12; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}

function hex(text) {
  return Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The address of an API method, signed, with the given parameters.
function url(method, params = {}) {
  const q = new URLSearchParams();
  const password = String(host.setting("password") || "");
  q.set("u", String(host.setting("username") || ""));
  if (host.setting("plainPassword") === "true") {
    q.set("p", `enc:${hex(password)}`);
  } else {
    const s = salt();
    q.set("t", host.crypto.md5(password + s));
    q.set("s", s);
  }
  q.set("v", api);
  q.set("c", client);
  q.set("f", "json");
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    for (const x of Array.isArray(v) ? v : [v]) q.append(k, String(x));
  }
  return `${server()}/rest/${method}?${q}`;
}

async function call(method, params) {
  let res;
  try {
    res = await fetch(url(method, params));
  } catch (e) {
    if (e.code) throw e;
    throw new Error(`${t("Can't reach the server")}: ${e.message || e}`);
  }
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  let body;
  try {
    body = await res.json();
  } catch {
    throw fail("setup", t("That address doesn't answer as a Subsonic server"));
  }
  const r = body["subsonic-response"];
  if (!r) throw fail("setup", t("That address doesn't answer as a Subsonic server"));
  if (r.status !== "ok") {
    const code = r.error?.code;
    const message = r.error?.message || t("The server turned the request down");
    // 40: wrong user name or password; 41: token sign-in not supported.
    if (code === 40) throw fail("signIn", t("Wrong user name or password"));
    if (code === 41) throw fail("setup", t("This server can't sign in with a token: turn on plain passwords in the plugin's settings"));
    if (code === 70) throw fail("unavailable", message);
    throw new Error(message);
  }
  return r;
}

const list = (x) => (Array.isArray(x) ? x : x ? [x] : []);

// ── Turning answers into the app's objects ──

const cover = (id, size = 600) => (id ? url("getCoverArt", { id, size }) : "");

function artistsOf(x) {
  const many = list(x.artists).filter((a) => a.name);
  if (many.length) return many.map((a) => ({ id: String(a.id || ""), name: a.name }));
  if (!x.artist) return [];
  return [{ id: String(x.artistId || ""), name: x.artist }];
}

function track(s) {
  return {
    id: String(s.id),
    name: s.title || s.name || "",
    artists: artistsOf(s),
    album: s.albumId || s.album ? { id: String(s.albumId || ""), name: s.album || "", imageUrl: cover(s.coverArt || s.albumId) } : undefined,
    duration: (s.duration || 0) * 1000,
    added: s.created || "",
  };
}

function album(a) {
  return {
    id: String(a.id),
    name: a.name || a.title || a.album || "",
    imageUrl: cover(a.coverArt || a.id),
    artists: artistsOf(a),
    released: a.year ? String(a.year) : "",
    saved: !!a.starred,
    added: a.created || "",
  };
}

function artist(a) {
  return {
    id: String(a.id),
    name: a.name || "",
    // Prefer the server's own cover art: Navidrome's artistImageUrl points at
    // /share/img, which only works when sharing is enabled. Other servers may
    // give only artistImageUrl (often an external link).
    imageUrl: cover(a.coverArt) || a.artistImageUrl || "",
    following: !!a.starred,
  };
}

function playlist(p) {
  return {
    id: String(p.id),
    name: p.name || "",
    imageUrl: cover(p.coverArt),
    description: p.comment || "",
    owner: p.owner || "",
    trackCount: p.songCount || 0,
    mine: !p.owner || p.owner === host.setting("username"),
    saved: true,
  };
}

// ── Account ──

export async function account() {
  if (!host.setting("server") || !host.setting("username")) return null;
  const username = String(host.setting("username"));
  await call("ping");
  let name = username;
  try {
    const r = await call("getUser", { username });
    name = r.user?.username || username;
  } catch {}
  return { id: username, name, imageUrl: url("getAvatar", { username }) };
}

// ── Search ──

export async function search({ query, kind = "tracks", offset = 0 }) {
  const counts = { songCount: 0, albumCount: 0, artistCount: 0 };
  const at = { tracks: ["songCount", "songOffset"], albums: ["albumCount", "albumOffset"], artists: ["artistCount", "artistOffset"] }[kind];
  if (kind === "playlists") {
    // The API can't search playlists; match the user's own by name.
    const q = String(query).toLowerCase();
    const r = await call("getPlaylists");
    const found = list(r.playlists?.playlist).filter((p) => (p.name || "").toLowerCase().includes(q));
    return { playlists: offset ? [] : found.map(playlist), more: false };
  }
  if (!at) return {};
  counts[at[0]] = page;
  const r = await call("search3", { query, ...counts, [at[1]]: offset });
  const s = r.searchResult3 || {};
  const out = {
    tracks: list(s.song).map(track),
    albums: list(s.album).map(album),
    artists: list(s.artist).map(artist),
  };
  out.more = (out.tracks.length || out.albums.length || out.artists.length) >= page;
  return out;
}

export async function album_({ id }) {
  const r = await call("getAlbum", { id });
  const a = r.album || {};
  return { album: album(a), tracks: list(a.song).map(track) };
}
export { album_ as album };

export async function artist_({ id }) {
  // A Subsonic artist page shows only the artist's albums, no songs.
  const r = await call("getArtist", { id });
  const a = r.artist || {};
  const albums = list(a.album).map(album).sort((x, y) => (y.released || "").localeCompare(x.released || ""));
  const out = artist(a);
  if (!out.imageUrl && albums[0]) out.imageUrl = albums[0].imageUrl;
  return { artist: out, albums };
}
export { artist_ as artist };

// ── The whole library ──
// On a Subsonic server everything on it is the user's library.

const libraryPage = 500;

export async function library({ kind, offset = 0 }) {
  if (kind === "tracks") {
    // An empty query lists every song (Navidrome, Gonic and Airsonic allow it).
    const r = await call("search3", { query: "", songCount: libraryPage, songOffset: offset, albumCount: 0, artistCount: 0 });
    const tracks = list(r.searchResult3?.song).map(track);
    return { tracks, more: tracks.length >= libraryPage };
  }
  if (kind === "albums") {
    const r = await call("getAlbumList2", { type: "alphabeticalByName", size: libraryPage, offset });
    const albums = list(r.albumList2?.album).map(album);
    return { albums, more: albums.length >= libraryPage };
  }
  if (kind === "artists") {
    if (offset) return { artists: [] };
    const r = await call("getArtists");
    const artists = list(r.artists?.index).flatMap((i) => list(i.artist)).map(artist);
    return { artists };
  }
  return {};
}

// ── Playlists ──

export async function playlists() {
  const r = await call("getPlaylists");
  return list(r.playlists?.playlist).map(playlist);
}

export async function playlist_({ id }) {
  const r = await call("getPlaylist", { id });
  const p = r.playlist || {};
  return { ...playlist(p), tracks: list(p.entry).map(track) };
}
export { playlist_ as playlist };

export async function createPlaylist({ name }) {
  const r = await call("createPlaylist", { name });
  if (r.playlist) return playlist(r.playlist);
  // Servers on API versions before 1.14 answer with nothing; find it by name.
  const all = await playlists();
  return all.filter((p) => p.name === name && p.mine).pop() || { id: "", name };
}

export async function renamePlaylist({ id, name }) {
  await call("updatePlaylist", { playlistId: id, name });
}

export async function deletePlaylist({ id }) {
  await call("deletePlaylist", { id });
}

export async function addToPlaylist({ id, trackIds }) {
  await call("updatePlaylist", { playlistId: id, songIdToAdd: trackIds });
}

export async function removeFromPlaylist({ id, trackIds }) {
  // The API removes by position, so find where these tracks are.
  const r = await call("getPlaylist", { id });
  const drop = new Set(trackIds.map(String));
  const at = list(r.playlist?.entry).flatMap((s, i) => (drop.has(String(s.id)) ? [i] : []));
  if (at.length) await call("updatePlaylist", { playlistId: id, songIndexToRemove: at });
}

// ── Starred: liked songs, saved albums, followed artists ──

let starred = null;

async function stars() {
  if (starred && starred.until > Date.now()) return starred.value;
  const r = await call("getStarred2");
  const s = r.starred2 || {};
  const value = { songs: list(s.song), albums: list(s.album), artists: list(s.artist) };
  starred = { value, until: Date.now() + 60e3 };
  return value;
}

async function star(on, params) {
  await call(on ? "star" : "unstar", params);
  starred = null;
}

export async function liked({ offset = 0 } = {}) {
  if (offset) return { tracks: [], more: false };
  return { tracks: (await stars()).songs.map(track), more: false };
}

export async function isLiked({ ids }) {
  const have = new Set((await stars()).songs.map((s) => String(s.id)));
  return Object.fromEntries(ids.map((id) => [id, have.has(String(id))]));
}

export const like = ({ id, on }) => star(on, { id });
export const saveAlbum = ({ id, on }) => star(on, { albumId: id });
export const followArtist = ({ id, on }) => star(on, { artistId: id });

export async function savedAlbums({ offset = 0 } = {}) {
  return offset ? [] : (await stars()).albums.map(album);
}

// ── Listening ──

export async function stream({ id, quality = "high" }) {
  if (host.setting("transcodeEnabled") === "true") {
    const bitrate = host.setting("transcodeBitrate").trim();
    if (!/^\d*$/.test(bitrate) || !Number.isSafeInteger(Number(bitrate))) {
      throw fail("setup", t("Enter a non-negative integer for the maximum bitrate"));
    }
    const format = host.setting("transcodeFormat").trim().toLowerCase();
    // The server decides the actual output quality.
    return { url: url("stream", { id, maxBitRate: Number(bitrate), format }) };
  }

  // "standard" asks the server to transcode down; otherwise the file as it is.
  const params = quality === "standard" ? { id, maxBitRate: 192, format: "mp3" } : { id, format: "raw" };
  return { url: url("stream", params), quality };
}

export async function played({ id }) {
  await call("scrobble", { id, submission: true });
}

export async function lyrics({ id }) {
  // OpenSubsonic: timed lyrics by song id.
  try {
    const r = await call("getLyricsBySongId", { id });
    const all = list(r.lyricsList?.structuredLyrics);
    const synced = all.find((l) => l.synced) || all[0];
    if (synced) {
      const offset = synced.offset || 0;
      const lines = list(synced.line).map((l) => ({
        start: synced.synced ? Math.max(0, (l.start || 0) - offset) : 0,
        text: l.value || "",
      }));
      if (lines.length) return synced.synced ? { lines } : { lrc: "", lines };
    }
  } catch (e) {
    if (e.code === "signIn" || e.code === "setup") throw e;
  }
  // Plain Subsonic: untimed lyrics by artist and title.
  const s = (await call("getSong", { id })).song || {};
  const r = await call("getLyrics", { artist: s.artist, title: s.title });
  const text = r.lyrics?.value || "";
  return text ? { lines: text.split(/\r?\n/).map((line) => ({ start: 0, text: line })) } : {};
}

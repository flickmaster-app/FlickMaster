# Make an add-on

An add-on answers questions from FlickMaster, such as "what can you play for this title?" You can write one as a small JavaScript package that runs on the device, or host one on your own web server.

New here? See [how add-ons work](../README.md#add-ons) first.

- [Your first add-on](#your-first-add-on)
- [A complete example](#a-complete-example)
- [The manifest](#the-manifest)
- [Video](#video)
- [Subtitles](#subtitles)
- [Catalogues and title info](#catalogues-and-title-info)
- [Ratings and parents guide](#ratings-and-parents-guide)
- [Tools your code can use](#tools-your-code-can-use)
- [Web pages](#web-pages)
- [Add-ons on a web server](#add-ons-on-a-web-server)
- [Add-ons that need each other](#add-ons-that-need-each-other)
- [Publish and update](#publish-and-update)

Only share add-ons for content you have the right to offer.

## Your first add-on

This one plays a single free film.

1. Make a folder with two files.

   `manifest.json`

   ```json
   {
     "id": "yourname.first",
     "name": "My first add-on",
     "version": "1.0.0",
     "description": "Plays one free film",
     "kind": "package",
     "entry": "main.js",
     "types": ["movie"],
     "resources": ["stream"],
     "permissions": { "hosts": [] }
   }
   ```

   `main.js`

   ```js
   export default {
     async streams(media) {
       if (util.normalizeTitle(media.title) !== "my film") return [];
       return [{ name: "My first add-on", quality: "1080p", url: "https://example.com/my-film.mp4" }];
     },
   };
   ```

2. Change the title and the link to a film you're allowed to share. Write the title in lower case without punctuation.
3. Zip the two files.
4. In FlickMaster, open **Account → Video sources → Upload a .zip file** and choose the zip.
5. Open the film's page and press Play.

If it doesn't work, open the add-on's page and read **Recent activity**. Anything you write with `log.info(...)` appears there. [Test mode](#test-mode) makes trying things out quicker.

## A complete example

**Commons demo** is a working add-on that uses nearly everything on this page, with comments in the code at every step. It plays freely licensed films from [Wikimedia Commons](https://commons.wikimedia.org), which has an open API and needs no key. Copy it, and take out what you don't need.

- [manifest.json](commons-demo/manifest.json): what it's called, can do and may contact, its settings and where updates come from. Each field is explained under [The manifest](#the-manifest).
- [main.js](commons-demo/main.js): the answers to FlickMaster's questions. Rows, search, title pages, video, subtitles, scores, a parents guide and a test channel, and it remembers what you played.
- [api.js](commons-demo/api.js): getting links from an API, with caching and a second try when the server is busy.
- [shows.json](commons-demo/shows.json): a list that comes with the add-on.

To try it, [download the zip](https://flickmaster.pages.dev/assets/commons-demo.zip) and install it under **Account → Video sources → Upload a .zip file**. Then tap the cloud at the top of Home and pick **Commons demo**. Its update addresses are only examples: change them, and the `id`, before you share your own.

## The manifest

`manifest.json` describes the add-on.

```json
{
  "id": "yourname.my-server",
  "name": "My Server",
  "version": "1.0.0",
  "description": "Plays movies from my home server",
  "author": "Your name",
  "website": "https://example.com/my-server",
  "updateUrl": ["https://example.com/my-server/manifest.json", "https://other.example.org/my-server/manifest.json"],
  "kind": "package",
  "entry": "main.js",
  "types": ["movie", "series"],
  "resources": ["stream"],
  "idPrefixes": [],
  "permissions": { "hosts": ["setting:server", "api.example.com"] },
  "settings": [
    { "key": "server", "label": "Server address", "type": "url", "required": true },
    { "key": "password", "label": "Password", "type": "password" },
    { "key": "hdr", "label": "Prefer HDR", "type": "boolean", "default": true }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | A unique name: letters, digits, `.`, `_` and `-`. Never change it once people use the add-on. |
| `kind` | `package` for JavaScript on the device, `remote` for a web server |
| `types` | `movie`, `series` or both |
| `resources` | What it can do (next table) |
| `idPrefixes` | Only ask about titles with these ids. `["tt"]` means titles with an IMDb id, `["tmdb:"]` titles with a TMDB id, and `["tmdb:", "tt"]` either one. Your code finds them in `media.imdbId` and `media.tmdbId`. Empty means any title. |
| `primary` | `true` if it should come first among add-ons that do the same job. FlickMaster then ticks **Make primary** when someone installs or updates it; they can untick it. Files on the device still come before it. Leave it out for add-ons that are only a backup. |
| `minAppVersion` | The oldest FlickMaster version your add-on works with, such as `"0.1.110"`. On an older version, FlickMaster asks people to update the app first instead of installing it. Leave it out if it works everywhere. |
| `website` | Your add-on's own web page, starting with `https://`, for help and news. FlickMaster shows it before installing and on the add-on's page, where people can open it, or scan it on a TV. It needs FlickMaster 0.1.116; older versions ignore it. Optional. |
| `support` | A page where people can give you something, such as `"https://ko-fi.com/yourname"`. It starts with `https://`. FlickMaster shows **Support the maker** on the add-on's page, with the whole address before it opens. The money goes to you; FlickMaster takes nothing. Not shown in the Google Play version. It needs FlickMaster 0.1.128; older versions ignore it. Optional. |
| `maker` | The address of your maker's page, starting with `https://`. See [Your maker's page](#your-makers-page). Your add-on has to be signed. Not shown in the Google Play version. It needs FlickMaster 0.1.128; older versions ignore it. Optional. |
| `signIn` | `true` if people sign in with a code. See [Sign in with a code](#sign-in-with-a-code). Only for `package` add-ons. It needs FlickMaster 0.1.128. Optional. |
| `icon` | The address of a logo, starting with `https://`. Only for `remote` add-ons; a `package` carries its own, see below. Optional. |
| `whatsNew` | What this version brings, in a few plain lines (`\n` starts a new one). FlickMaster shows it when people update, and on the add-on's page. It needs FlickMaster 0.1.116. Optional. |
| `updateUrl` | Where new versions are, starting with `https://`: the address of your zip, or of a manifest with `packageUrl`. One address, or a list that's tried in order. See [Publish and update](#publish-and-update). It needs FlickMaster 0.1.116; older versions ignore it. Optional. |
| `permissions.hosts` | The only sites its code may contact |
| `settings` | What the user can fill in. FlickMaster builds the settings page for you. |

| In `resources` | You write | It provides |
|---|---|---|
| `stream` | `streams(media)`, and `resolve(candidate)` if needed | Video |
| `subtitles` | `subtitles(media)`, and `resolveSubtitle(track)` if needed | Subtitles |
| `catalog` | `catalog(request)` | Rows to browse and search |
| `meta` | `meta(request)` | Details of titles from your own catalogue |
| `ratings` | `ratings(media)` | Scores |
| `parents_guide` | `parentsGuide(media)` | What's in a title |
| `live` | `channels()`, and `resolveChannel(channel)` if needed | Live TV channels, with a guide |

### Logo

Put a square picture called `logo.png` next to `manifest.json` in the zip. There's nothing to fill in. FlickMaster shows it in the list of add-ons, before installing and when sharing. Without one, people see the first letter of the name.

256 × 256 pixels is plenty. `logo.webp` and `logo.jpg` work too. A logo over 512 KB isn't shown. Use only a picture you made or may use, never the logo of another company. When your add-on's files are shared inside a link, the logo stays behind to keep the link short. It needs FlickMaster 0.1.126; older versions ignore it.

### Hosts

Write hosts as `api.example.com`, `*.example.com` or `192.168.1.*`. Use `setting:server` for the address the user typed in the setting called `server`. `*` allows every site; avoid it, because people will trust your add-on less.

### Settings

| `type` | Shown as | Your code gets |
|---|---|---|
| `text`, `password`, `url` | A text box | Text |
| `number` | A number box | A number |
| `boolean` | A switch | `true` or `false` |
| `select` | Buttons side by side for a few short options, otherwise a list; pick one | The chosen `value` |
| `multiselect` | A list, pick any | An array of chosen `value`s |

`select` and `multiselect` need `"options": [{ "value": "en", "label": "English" }]`. You can add a `description`, a `default`, and `"required": true` to any setting. Descriptions are always shown in full, so write as much as people need.

Long keys and addresses are no trouble on a TV: people can press **Type it on your phone**, scan a code, and paste them there. You don't have to do anything for it.

To sort settings into sections, put those that belong together inside a group. All settings share one card, and each group gets its own heading in it:

```json
"settings": [
  { "key": "firstOnly", "label": "Stop at the first server that works", "type": "boolean", "default": true },
  {
    "group": "Servers",
    "description": "Switch off the ones you don't want to use.",
    "settings": [
      { "key": "serverA", "label": "Server A", "type": "boolean", "default": true },
      { "key": "serverB", "label": "Server B", "type": "boolean", "default": true }
    ]
  }
]
```

The group's `description` is optional. Your code gets every setting by its `key` as usual, such as `ctx.settings.serverA`, whichever group it's in. Settings without a group come first, and a group can't contain another group.

If you change a setting's type in an update, for example from `select` with "on" and "off" to `boolean`, people who already saved it keep the old value until they press **Save** again. Make your code accept both.

Groups need a FlickMaster version newer than 0.1.106. Older versions can't install an add-on that has them. Those versions don't know `minAppVersion` either, so they show a general error instead of asking for an update.

## Video

There are two steps:

1. **`streams(media, ctx)`** runs when a title's page opens. Return what you can play.
2. **`resolve(candidate, ctx)`** runs just before playback. Use it for links that expire quickly or take work to make. You don't need it if `streams` already gave a `url`.

```js
export default {
  async streams(media, ctx) {
    const found = await http.getJson(ctx.settings.server + "/search", { query: { q: media.title, year: media.year } });
    return found.files.map((f) => ({ id: f.id, name: "My Server", quality: f.quality, data: { file: f.id } }));
  },

  async resolve(candidate, ctx) {
    const r = await http.postJson(ctx.settings.server + "/play/" + candidate.data.file, {});
    return { url: r.url, expiresAt: r.expires };
  },
};
```

### What you receive

`media` describes the title:

```json
{
  "type": "series",
  "title": "Example Show",
  "originalTitle": "Example Show",
  "alternativeTitles": [],
  "year": 2020,
  "imdbId": "tt0000000",
  "tmdbId": 12345,
  "season": 1,
  "episode": 2,
  "episodeTitle": "The Second One",
  "releaseDate": "2020-01-08"
}
```

Any of the ids can be missing, and movies have no season or episode. For titles from your own catalogue, `id` and `episodeId` hold your ids.

`ctx` holds `settings` (what the user filled in), `addon` (your id, name and version) and `app` (the app's name, version and platform).

### What you return from `streams`

Every field is optional, but each result needs a `url` or some `data` for `resolve`.

| Field | Meaning |
|---|---|
| `id` | A name for this result that stays the same each time |
| `name`, `title` | A short label, and a longer one such as the file name |
| `quality` | `2160p`, `1080p`, `720p` or `480p` |
| `url` | The video |
| `data` | Anything you want back in `resolve` |
| `needsResolve` | `true` if `resolve` must run even though there is a `url` |
| `headers` | Request headers the video needs, such as `Authorization` |
| `mimeType` | For example `application/x-mpegURL` for HLS |
| `sizeBytes`, `videoCodec`, `audioCodec`, `audioChannels`, `hdr`, `language` | Details that help people choose |
| `subtitles` | Subtitles that belong to this video |
| `chapters` | `[{ "title": "Opening", "startMs": 0 }]` |
| `expiresAt` | When the link stops working, in seconds since 1970 |

`resolve` returns the link as text, or an object with `url` and any of `headers`, `subtitles`, `mimeType`, `chapters` and `expiresAt`.

If a link stops working, FlickMaster may ask you for a new one, so give each result a steady `id`.

### Say why there's nothing

When you have nothing to offer and the person can do something about it, return an object with a `message` instead of an empty list. FlickMaster shows it in **Sources** with your add-on's name.

```js
return { streams: [], message: { text: "Your sign-in has ended. Sign in again to keep watching.", action: "settings" } };
```

`action` adds one button, or leave it out:

| `action` | The button |
|---|---|
| `settings` | **Open its settings**, if your add-on has settings |
| `website` | **Open its website**, if the manifest has a `website` |
| `signin` | **Sign in**, or **Sign in again**, if your manifest has `"signIn": true` |
| `retry` | **Search again**, for when something has to be switched on first |

Write one or two short sentences, up to 200 characters. Links are taken out. If you return streams too, the message isn't shown. It needs FlickMaster 0.1.128; older versions show an empty list.

## Subtitles

```js
export default {
  async subtitles(media) {
    return [{ url: "https://example.com/film.en.srt", language: "en", label: "English", format: "srt" }];
  },
};
```

If making a link uses up a daily limit, leave out `url` and return `needsResolve: true` with your own `data`. **`resolveSubtitle(track)`** is then called only for the subtitle the user picks. Return the link, or `{ url, format }`.

### Help the app pick the right one

A film comes in several versions, and a subtitle made for one can be early or late on another. Say what you know about each subtitle, and the app puts those that suit the video first:

| Field | What it says |
|---|---|
| `releases` | The releases it was made for, as a list of names, like `["Film.2010.1080p.BluRay"]` |
| `fps` | Frames a second of that video, as a number, like `23.976` |
| `downloads` | How often it was downloaded, as a whole number |
| `hearingImpaired` | `true` when sounds are described too |
| `foreignOnly` | `true` when it only has the lines in another language |

All of them are optional. Leave out what you don't know.

## Catalogues and title info

List your catalogues in the manifest:

```json
{
  "resources": ["catalog", "meta", "stream"],
  "idPrefixes": ["myserver:"],
  "catalogs": [
    { "id": "recent", "name": "Recently added", "type": "movie", "extra": ["skip"] },
    { "id": "all", "name": "My movies", "type": "movie", "extra": ["search", "genre", "skip"],
      "genres": ["Action", "Family"], "showOnHome": false }
  ]
}
```

`extra` says what the catalogue supports: searching, picking a genre, and loading more (`skip`).

**`catalog(request)`** receives `{ id, type, skip, search, genre }` and returns titles:

```json
[{ "id": "myserver:123", "type": "movie", "name": "Summer Trip", "year": 2021,
   "poster": "https://example.com/poster.jpg", "background": "https://example.com/wide.jpg",
   "rating": 7.5, "genres": ["Travel"] }]
```

Add `imdbId` or `tmdbId` if you know them, and FlickMaster fills in the title's page. Otherwise it calls **`meta({ type, id })`**:

```json
{ "id": "myserver:7", "type": "series", "name": "Family Holidays", "description": "Our trips.",
  "poster": "https://example.com/7.jpg", "year": 2020, "runtime": 45,
  "cast": [{ "name": "Alex", "character": "Self" }],
  "videos": [{ "id": "myserver:7:1:1", "title": "The Coast", "season": 1, "episode": 1,
               "overview": "Day one.", "released": "2020-12-24" }] }
```

`videos` lists the episodes of a series.

## Live TV

`channels(_, ctx)` returns all your channels at once. FlickMaster keeps them for a few hours and shows them under **Live TV**, together with the person's own playlists. The page, the guide and the player are the app's.

```js
async function channels() {
  return {
    channels: [
      {
        name: "City News",
        id: "city-news",
        url: "https://example.org/city.m3u8",
        logo: "https://example.org/city.png",
        categories: ["News"],
        languages: ["en"],
        countries: ["KE"],
        guideId: "city.example",
      },
    ],
    guides: ["https://example.org/guide.xml.gz"],
  };
}
```

- Only `name`, `id` and a `url` are needed. Keep the `id` the same between calls, because favourites depend on it.
- `languages` and `countries` let people choose channels by them. `headers` and `number` are optional too.
- `guides` are XMLTV files, plain or gzipped. `guideId` is the channel's id in them; without it, the channel's name is used. An id that ends in its country (`CNN.us`) keeps channels of the same name in other countries apart.
- An add-on can bring only guides (`channels: []`): they fill in what's on for the channels people already have.
- Already have an M3U playlist? Return `playlist: "https://example.org/channels.m3u"` instead of listing the channels.
- A channel that is also in one of the person's own playlists is shown once, as theirs.
- If links expire, give the channel `needsResolve: true` and anything you need in `data`. `resolveChannel(channel)` runs each time someone watches it, and returns `{ url, headers }`.

## Ratings and parents guide

**`ratings(media)`** returns scores. `score` is from 0 to 1.

```json
[{ "source": "My Film Club", "value": "8.1/10", "score": 0.81, "votes": 240, "url": "https://example.com/film" }]
```

**`parentsGuide(media)`** returns what to expect. `severity` is `none`, `mild`, `moderate` or `severe`.

```json
{ "certification": "PG-13", "source": "My Film Club",
  "categories": [{ "name": "Violence & gore", "severity": "mild", "items": ["A short sword fight"] }] }
```

## Tools your code can use

Use `await` with all of these except `log` and `util.normalizeTitle`.

| Tool | What it does |
|---|---|
| `http.getJson(url, opts)`, `http.postJson(url, json, opts)` | Fetches JSON; fails on an HTTP error |
| `http.get(url, opts)`, `http.post(url, body, opts)`, `http.request(opts)` | Any request. Gives `{ status, ok, url, headers, body, text(), json(), header(name) }` |
| `storage.get(key)`, `storage.set(key, value)`, `storage.remove(key)` | Remembers things between calls, such as a sign-in, until you remove them |
| `cache.get(key)`, `cache.set(key, value, seconds)`, `cache.remove(key)` | Keeps things for a while, such as a list you fetched. `get` gives `null` once the time is over. Without `seconds`, it's a day |
| `cache.use(key, seconds, make)` | What's cached, or else what your function `make` returns, cached for next time |
| `html.select(html, selector, baseUrl)`, `html.selectFirst(...)` | Finds elements in HTML. Each has `tag`, `text`, `html`, `attrs`, `href` and `src` |
| `util.normalizeTitle(text)` | `"Amélie & Co.!"` becomes `"amelie and co"`, for comparing titles |
| `util.base64Encode`, `util.base64Decode`, `util.md5`, `util.sha1`, `util.sha256` | Encoding and hashes |
| `util.sleep(ms)` | Waits |
| `log.info(...)`, `log.warn(...)`, `log.error(...)` | Writes to **Recent activity** |

`opts` can hold `headers`, `query`, `json`, `form`, `body`, `timeoutMs`, `followRedirects` and `throwOnError`.

You can split your code into files and import them: `import { search } from "./api.js"`. Data works too: `import films from "./films.json"`.

### Keep data on the device

An add-on can keep up to **1 MB** on the device, for `storage` and `cache` together. Anything that can be written as JSON can go in: text, numbers, lists and objects.

```js
const films = await cache.use("films", 6 * 3600, () => http.getJson("https://api.example.com/films"));
```

- `storage` is for what you can't get again, such as a sign-in. When it doesn't fit, `storage.set` throws an error.
- `cache` is for what you can fetch again. When room is needed, the oldest goes first. `cache.set` gives `false` if something is too big to keep.
- It stays when your add-on updates, and goes when someone removes it. It isn't shared, synced or sent anywhere.
- `cache` needs FlickMaster 0.1.116. If you use it, set `"minAppVersion": "0.1.116"`.

**Limits.** Each call has 30 seconds and 64 MB of memory, and starts fresh, so keep anything you need later in `storage` or `cache`. There is no access to files, other add-ons, or sites missing from `permissions.hosts`. If your code throws an error, FlickMaster shows it on your add-on's page and carries on with the others.

## Sign in with a code

If your service has accounts, people don't have to type a password on their TV. Your add-on shows a code, they approve it on your own website with their phone, and the TV goes on by itself. FlickMaster never sees their password.

Put `"signIn": true` and `"minAppVersion": "0.1.128"` in the manifest, and export these functions:

```js
export default {
  // Ask your server for a code.
  async signIn(_, ctx) {
    const r = await http.postJson("https://api.example.com/device/start", {});
    return {
      url: r.urlWithCode,            // opened on the phone, best with the code in it
      page: "https://example.com/tv", // a short address, for who types it
      code: r.userCode,              // what both screens show, such as "KTRM-4821"
      every: 5,                      // seconds between two looks
      expiresIn: 600,                // seconds the code works
      data: { deviceCode: r.deviceCode },
    };
  },

  // Called every few seconds with your `data`. Return null while you wait.
  async checkSignIn(data, ctx) {
    const r = await http.postJson("https://api.example.com/device/check", data);
    if (!r.token) return null;
    await storage.set("token", r.token);
    return { name: r.name };
  },

  // Optional: tell your server.
  async signOut(_, ctx) {
    await http.postJson("https://api.example.com/sign-out", { token: await storage.get("token") });
  },
};
```

- Keep the sign-in in `storage`. Signing out empties it, also without a `signOut` function.
- If the person says no on your website, return `{ error: "You said no on the website." }`.
- Until someone has signed in, your add-on stays off. Signing in switches it on.
- When the sign-in ends, return a message with `action: "signin"`, see [Say why there's nothing](#say-why-theres-nothing).
- Each device signs in by itself. A sign-in is never shared or synced.
- Your website should show the same code and ask before it approves, so nobody approves a stranger's TV.
- Your own server must check the sign-in each time it gives out a video. A key inside an add-on can be found.

## Web pages

Some sites build their content with JavaScript, so `http.get` finds nothing useful. An add-on with `"webview": true` in `permissions` can load a page in the background, with Android's own WebView, and read it. Whoever installs an add-on sees which sites it connects to, and whether it loads web pages, so say why in your description.

```js
const titles = await web.use("https://example.com/films", async (page) => {
  await page.waitFor(".film");
  return page.evaluate(() => [...document.querySelectorAll(".film h2")].map((e) => e.textContent));
});
```

- `page.waitFor(selector)` waits for an element.
- `page.evaluate(fn, ...args)` runs in the page. Return text or plain data, not elements.
- `page.click(selector)` clicks something.
- `page.html()`, `page.title()` and `page.url()` read the page.

List every host the page's scripts come from, or they are blocked. Use `http` when you can: it is much faster.

## Add-ons on a web server

A remote add-on is a web server, or just a folder of files, that answers these addresses:

| Request | Answer |
|---|---|
| `GET /manifest.json` | The manifest, with `"kind": "remote"` |
| `GET /stream/{type}/{id}.json` | `{ "streams": [...] }` |
| `POST /resolve` with `{ "media", "candidate" }` | `{ "url": "..." }` |
| `GET /subtitles/{type}/{id}.json` | `{ "subtitles": [...] }` |
| `GET /catalog/{type}/{catalogId}.json` | `{ "metas": [...] }` |
| `GET /meta/{type}/{id}.json` | `{ "meta": {...} }` |
| `GET /ratings/{type}/{id}.json` | `{ "ratings": [...] }` |
| `GET /parents_guide/{type}/{id}.json` | `{ "guide": {...} }` |
| `GET /channels.json` | `{ "channels": [...], "playlist": "...", "guides": [...] }` |
| `POST /resolve-channel` with the channel | `{ "url": "..." }` |

The lists hold the same objects as above. For streams, subtitles, ratings and the parents guide, the address also carries what is known about the title: `?title=&year=&imdb=&tmdb=&season=&episode=`, plus `id` and `episodeId` for titles from a catalogue add-on. Catalogues get `skip`, `search` and `genre`.

`{id}` is the first id that matches your `idPrefixes`: `tt1727587` for a movie, `tt0903747:1:2` for season 1, episode 2. Answer **404** when you have nothing.

Install it with the address of its `manifest.json`.

## Add-ons that need each other

If your video add-on relies on another add-on's catalogue, say so. When someone opens a playlist shared with them, FlickMaster lists the add-ons it needs, including these.

```json
{
  "id": "yourname.myserver-video",
  "resources": ["stream"],
  "idPrefixes": ["myserver:"],
  "requires": [
    { "id": "yourname.myserver-catalog", "name": "My Server",
      "url": "https://example.com/myserver/manifest.json", "reason": "Lists the titles" }
  ]
}
```

In the catalogue add-on, add `"providesIdPrefixes": ["myserver:"]`. Use `worksWith` in place of `requires` for add-ons that are only a good match.

## Test mode

While you're working on an add-on, you don't have to install it again after every change.

1. Put your zip at a web address, such as a small web server on your computer, and install the add-on from there.
2. Open the add-on's page. Under **For makers**, switch on **Test mode**.
3. Change your code, zip it, and press **Reload now**. The version number can stay the same, and the settings stay as they are.

In test mode, **Sources** also shows your add-on's error as it is, with the file and the line, and a button that reloads the add-on and searches again. If the new zip asks for more hosts or does more than before, FlickMaster shows that and asks first.

Test mode is only on that device and only for that add-on. Secured add-ons don't have it. It needs FlickMaster 0.1.128.

## Publish and update

**Your add-on is yours.** You keep the copyright and decide how others may use it and pass it on. You're also responsible for what it does and for having the rights it needs. Add a licence or a line in the description if you want to say what's allowed.

- **Share a zip.** Put it online and give people the address, or send them the file or a link from the app, see [Share it from the app](#share-it-from-the-app).
- **Share a manifest.** Put `manifest.json` online with `"packageUrl"` set to the zip's address. People install from the address of the manifest.
- **Update.** Raise `version`, keep the same `id`, and replace the file at the same address. Installing it again always replaces the old one. A remote add-on's answers change as soon as your server's do.

### Let it update by itself

Set `updateUrl` in your manifest to the address of an online `manifest.json`, or of your zip. It works however people got your add-on, also from a friend's file.

**With an online manifest.** This is the better way: the daily look only downloads a tiny file, and the zip only when there's a new version. There are two manifests, each with its own job.

The one **inside the zip** is the add-on itself, with all its fields. Its `updateUrl` says where to look:

```json
"version": "1.0.0",
"updateUrl": "https://example.com/films/manifest.json"
```

The one **online**, always at that address, says what's newest and where its zip is. It needs only these fields:

```json
{
  "id": "yourname.films",
  "name": "My films",
  "version": "1.1.0",
  "kind": "package",
  "packageUrl": "https://example.com/films/films-1.1.0.zip"
}
```

Add `minAppVersion` there too if you use it. `packageUrl` is one address, not a list. For each new version:

1. Raise `version` inside the zip, and write `whatsNew` there.
2. Put the new zip online, under any name.
3. Last, change `version` and `packageUrl` in the online manifest. Use the same `version` as in the zip: if only the online one is higher, the zip is downloaded each day and never installed.

**With only a zip.** Set `updateUrl` to the zip's own address and replace the zip there for each new version. Its address must stay the same, so leave the version out of its name. The whole zip is downloaded at each look, so this suits small add-ons.

Either way, the address must give the file itself, not a page with a download button. The address can end in anything: FlickMaster looks at what's in the file, not at its name. Only an add-on on a web server needs the name `manifest.json`.

Only the `updateUrl` inside the installed add-on counts, so each version says where the next one is. To move, put out a version at the old address with the new address in its `updateUrl`; FlickMaster looks there from then on. Keep the old address up for a while, for people who open the app rarely.

`updateUrl` can also be a list. FlickMaster tries the addresses in order and goes to the next when one can't be reached or has something else on it. Put an online manifest on two different sites, each with a `packageUrl` to the zip on its own site: if the manifest or the zip of the first can't be downloaded, the second is used. Put each new version on both, because a site that still has the old one counts as nothing new.

From version 0.1.116, FlickMaster looks once a day, when it opens. If the `version` there is higher and the `id` is the same, it installs it and keeps the user's settings. It asks the user first if the new version has more in `resources` or `permissions.hosts`, or now uses `webview`, or if either address doesn't start with `https://`. People can switch this off on the add-on's page.

Without `updateUrl`, FlickMaster looks at the address the add-on was installed from. One installed from a file then stays as it is.

### Sign your add-on

Sign your add-on so nobody else can put out an update in your name. Once someone has your signed add-on, FlickMaster only updates it with one signed with the same key. Anything else with the same `id` is refused, also when it comes in a file or a link.

On your phone, install your add-on and open its page. Under **For makers**:

1. Tap **Sign this add-on**, then **Make my key**. You do this once; the same key signs all your add-ons.
2. Choose a password and save the key's file somewhere safe. **If you lose the key, you can't update the add-ons you signed with it. Nobody can make it again, not even us.** Never give the file to anyone.
3. Share your add-on, or use **Send as file** and put that zip online. The signature is inside.

For each new version, install the new zip on your phone, tap **Sign it** when FlickMaster asks, and send it as a file again. Put that signed zip online: an unsigned one is refused. In test mode, **Reload now** signs it for you.

On a new phone, tap **Upload my key** and choose the file you saved.

Good to know:

- **Signed** on an add-on's page means it comes from the same maker as before. It doesn't say who that is.
- Sign first, then share it as a secured add-on if you want to. The signature goes along.
- If people already have your add-on unsigned, put the signed one at its `updateUrl`. They get it from there; a signed file from someone else can't take its place.
- If you change anything in a signed zip by hand, it can't be installed. Sign it again.
- Add-ons on a web server can't be signed. Their address shows who they're from.
- It needs FlickMaster 0.1.128. Older versions install signed add-ons too, but don't check them.

### Your maker's page

Your page in FlickMaster shows all your add-ons, and people can follow you. When you add one, FlickMaster tells your followers on their Home. You don't write that message, and it comes at most once a week. Nobody counts followers, not even us.

Put a file such as this online:

```json
{
  "name": "Your name",
  "about": "We make add-ons for home servers and free films.",
  "picture": "https://example.com/me.png",
  "website": "https://example.com",
  "support": "https://ko-fi.com/yourname",
  "key": "your maker code",
  "addons": [
    { "id": "yourname.films", "name": "My films", "description": "Films anyone may watch", "version": "1.1.0", "url": "https://example.com/films/manifest.json" }
  ]
}
```

1. Sign your add-on. Then tap **Signed by you** to copy your maker code, and paste it as `key`. It's no secret.
2. Put the file's address in your add-ons' manifests as `maker`, and sign them.
3. To add a new add-on, add it to the list in the file.

People open your page by tapping your name on an add-on's page. It only opens if the `key` in the file is the one your add-on was signed with, and **Get** only installs add-ons signed with it too. `about`, `picture`, `website`, `support`, `description` and `version` are optional. All addresses start with `https://`.

### Share it from the app

On your phone, open **Account**, tap **Share** at the top and choose **Share my add-ons**, or tap the share button on an add-on's own page. Your settings and sign-ins are never sent.

- **Share link** sends one or more add-ons in a single link. Switch on **Include the app** for friends who don't have FlickMaster yet: the page the link opens then helps them get it first. Links need FlickMaster 0.1.126.
- **Send as file** sends them as one file, for example when they're too big for a link. A file with several add-ons needs FlickMaster 0.1.116 or newer to open.

On a TV, pick one add-on. **Share link** shows a code to scan with a phone, and **Send over Wi-Fi** sends it to a phone or TV nearby. A link that's too long for a code can only go over Wi-Fi. The code needs FlickMaster 0.1.127 on the TV.

**What's in a link.** If your add-on has an `updateUrl`, FlickMaster first downloads it from there, the way your friend's phone will. If that works, only the address goes in the link, so the link stays short however big your add-on is. The add-on at the address must have the same `id`, and the same `version` or a newer one.

If `updateUrl` is a list, the first address that works is used. If none works, or your add-on has no `updateUrl`, its files go in the link instead. A chat message can hold only a few thousand letters, so that suits small add-ons. For a bigger one, the app offers **Send as file**.

An address is read when your friend opens the link, so they get your newest version. Files in a link stay the version you sent.

An add-on on a web server has no files to send: its address always goes in the link.

### Share it as a secured add-on

To keep others from reading your files, switch on **Share as a secured add-on** before you share. People can install and use it, but not open or copy its files, and it stays secured when they pass it on. The switch isn't shown for one that's already secured.

To let a secured add-on update itself, put the secured zip online, not the open one:

1. Install your add-on in FlickMaster.
2. Share it with **Share as a secured add-on** on and **Send as file**, for example to yourself.
3. Put that zip online at your `updateUrl`, or at the `packageUrl` of your online manifest. Do this again for each new version.

If the zip at the address is open to read, a link to a secured add-on carries its files instead of the address. Keep your own unlocked copy: a secured one can't be opened again. It isn't a safe for secrets either, so never put passwords or private keys in an add-on.

### Before you share it

Check that:

- it works on a phone and a TV
- `permissions.hosts` lists only what it needs
- your zip contains no passwords or private keys, nor the file with your signing key
- the description says plainly what it does

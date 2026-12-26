# Make an add-on

An add-on answers questions from FlickMaster, such as "what can you play for this title?" You can write one as a small JavaScript package that runs on the device, or host one on your own web server.

New here? See [how add-ons work](../README.md#add-ons) first.

- [Your first add-on](#your-first-add-on)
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

If it doesn't work, open the add-on's page and read **Recent activity**. Anything you write with `log.info(...)` appears there.

## The manifest

`manifest.json` describes the add-on.

```json
{
  "id": "yourname.my-server",
  "name": "My Server",
  "version": "1.0.0",
  "description": "Plays movies from my home server",
  "author": "Your name",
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
| `idPrefixes` | Only ask about titles with these ids. `["tt"]` means titles with an IMDb id. Empty means any title. |
| `primary` | `true` if it should come first among add-ons that do the same job. FlickMaster then ticks **Make primary** when someone installs or updates it; they can untick it. Files on the device still come before it. Leave it out for add-ons that are only a backup. |
| `minAppVersion` | The oldest FlickMaster version your add-on works with, such as `"0.1.110"`. On an older version, FlickMaster asks people to update the app first instead of installing it. Leave it out if it works everywhere. |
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
[{ "id": "myserver:123", "type": "movie", "name": "Safari Trip", "year": 2021,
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
| `storage.get(key)`, `storage.set(key, value)`, `storage.remove(key)` | Remembers things between calls, such as a sign-in |
| `html.select(html, selector, baseUrl)`, `html.selectFirst(...)` | Finds elements in HTML. Each has `tag`, `text`, `html`, `attrs`, `href` and `src` |
| `util.normalizeTitle(text)` | `"Amélie & Co.!"` becomes `"amelie and co"`, for comparing titles |
| `util.base64Encode`, `util.base64Decode`, `util.md5`, `util.sha1`, `util.sha256` | Encoding and hashes |
| `util.sleep(ms)` | Waits |
| `log.info(...)`, `log.warn(...)`, `log.error(...)` | Writes to **Recent activity** |

`opts` can hold `headers`, `query`, `json`, `form`, `body`, `timeoutMs`, `followRedirects` and `throwOnError`.

You can split your code into files and import them: `import { search } from "./api.js"`. Data works too: `import films from "./films.json"`.

**Limits.** Each call has 30 seconds and 64 MB of memory, and starts fresh, so keep anything you need later in `storage`. There is no access to files, other add-ons, or sites missing from `permissions.hosts`. If your code throws an error, FlickMaster shows it on your add-on's page and carries on with the others.

## Web pages

Some sites build their content with JavaScript, so `http.get` finds nothing useful. An add-on with `"webview": true` in `permissions` can open a page in a hidden browser and read it. FlickMaster mentions this when someone opens the zip to install it, so say why in your description.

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

## Publish and update

- **Share a zip.** Put it online and give people the address, or send them the file.
- **Share a manifest.** Put `manifest.json` online with `"packageUrl"` set to the zip's address. People install from the address of the manifest.
- **Update.** Raise `version`, keep the same `id`, and replace the file at the same address. Tell people a new version is out: installing it again replaces the old one. A remote add-on's answers change as soon as your server's do.

To keep others from reading your files, install the add-on in FlickMaster, tap the share button on its page, switch on **Lock the shared file** and tap **Share**. The shared .zip installs as usual but can't be opened, and stays locked when passed on. It isn't a safe for secrets: never put passwords or private keys in an add-on. Keep your own unlocked copy.

Before you share it, check that:

- it works on a phone and a TV
- `permissions.hosts` lists only what it needs
- your zip contains no passwords or private keys
- the description says plainly what it does

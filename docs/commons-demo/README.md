# Commons demo

An example add-on with nearly everything an add-on can do. It really works: it plays freely licensed films from
[Wikimedia Commons](https://commons.wikimedia.org), which has an open API and needs no key. The comments in the code explain each part.

| File | What's in it |
|---|---|
| `manifest.json` | What the add-on is called, can do, may contact, and asks the user |
| `main.js` | The answers to FlickMaster's questions. Start reading here |
| `api.js` | Everything that talks to Commons: requests, errors, caching |
| `shows.json` | A list that comes with the add-on: one show and its episodes |

| Want to see how to… | Look at |
|---|---|
| get links from an API | `ask` and `fetchFilms` in `api.js`, then `streams` and `resolve` in `main.js` |
| keep something on the device | `playedBefore` and `rememberPlayed` in `main.js` |
| cache what you fetched | `cache.use` and `films` in `api.js` |
| cope with a busy server | `ask` in `api.js` |
| make rows, search and pages of titles | `catalog` and `meta` in `main.js` |
| offer subtitles | `subtitles` and `resolveSubtitle` in `main.js` |
| use settings and groups of settings | `settings` in `manifest.json`, `ctx.settings` in `main.js` |
| bring a Live TV channel | `channels` and `resolveChannel` in `main.js` |

## Try it

Zip the files (`manifest.json` at the top of the zip, not in a folder) and choose **Account → Video sources → Upload a .zip file**.
Then tap the cloud at the top of Home and pick **Commons demo** to see its rows. What the add-on logs is on its page, under **Recent activity**.

## Make it yours

In `manifest.json`, change:

- `id`: your own, like `yourname.films`. Never change it after that.
- `name`, `author`, `description` and `website`.
- `updateUrl`: the addresses here are only examples and lead nowhere.
- `permissions.hosts`: the sites your code contacts, and no others.
- `idPrefixes`: take it out if you have video for films from everywhere, not just your own titles.

## Let it update by itself

1. Put the zip online, and next to it a `manifest.json`: a copy of the one in the zip, plus the zip's address.

   ```json
   { "id": "yourname.films", "name": "…", "version": "1.1.0", "kind": "package",
     "packageUrl": "https://example.com/films/films-1.1.0.zip" }
   ```

2. `updateUrl` in the add-on is the address of that online manifest. It can be a list: put the same files on a second site, and
   updates still arrive when the first is down.
3. For each new version: raise `version`, write `whatsNew`, make a new zip, and replace the online manifest last.

FlickMaster looks once a day. If the new version wants to contact more sites or do more, it asks the user first.
Moving to another address? Bring out one more version at the old one, with the new address in its `updateUrl`.

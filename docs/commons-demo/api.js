// Everything that talks to Wikimedia Commons is in this file, so main.js only deals with FlickMaster's questions.
// The API is open, without a key: https://commons.wikimedia.org/w/api.php

const API = "https://commons.wikimedia.org/w/api.php";
const HOUR = 3600; // cache times are in seconds

// Commons only answers programs that say who they are. Put your own add-on's name here, and a page where they can reach you.
export const NAMED = { "User-Agent": "commons-demo-addon/1.0" };

// The rows and genres in the manifest, and the Commons category behind each.
const CATEGORIES = { "Cartoons": "Animated films", "Short cartoons": "Animated short films", "Silent films": "Silent films" };

/** One question to the API. Every other function here goes through it, so headers and errors are handled in one place. */
async function ask(query) {
  const options = {
    headers: NAMED,
    query: { action: "query", format: "json", formatversion: 2, ...query },
    timeoutMs: 12000, // a whole call to your add-on may take 30 seconds, so leave room for a second try
  };
  let answer = await http.get(API, options);
  // 429 and 503 mean "too busy" or "you ask too often": wait once, then give up.
  if (answer.status === 429 || answer.status === 503) {
    log.warn("Commons is busy, trying once more");
    await util.sleep(3000);
    answer = await http.get(API, options);
  }
  // What you throw is what people read on your add-on's page, so write it for them.
  if (!answer.ok) throw new Error("Wikimedia Commons didn't answer (" + answer.status + "). Try again in a minute.");
  const json = answer.json();
  if (json.error) throw new Error("Wikimedia Commons said: " + json.error.info);
  return json.query || {};

  // An API with a key? Ask for the key in a setting of the type "password", and send it along:
  //   headers: { Authorization: "Bearer " + ctx.settings.key }
  // An API that wants a sign-in first:
  //   const { token } = await http.postJson("https://api.example.com/login", { user, password });
  //   await storage.set("token", token);   // and sign in again when you get a 401
}

/** Films in a category, 20 at a time. The whole list of ids is cached, so the next pages cost one small request each. */
export async function inCategory(genre, skip) {
  const category = CATEGORIES[genre] || CATEGORIES.Cartoons;
  const ids = await cache.use("ids:" + category, 24 * HOUR, async () => {
    const found = await ask({ list: "categorymembers", cmtitle: "Category:" + category, cmtype: "file", cmlimit: 500 });
    return found.categorymembers.filter((f) => /\.(webm|ogv)$/i.test(f.title)).map((f) => f.pageid);
  });
  return films(ids.slice(skip, skip + 20));
}

/** Films that match what someone typed. */
export async function search(text, skip) {
  // Any text can be a part of a key. A hash keeps it short and even.
  const key = "search:" + (await util.sha256(util.normalizeTitle(text) + ":" + skip));
  const ids = await cache.use(key, 6 * HOUR, async () => {
    const found = await ask({ list: "search", srsearch: "filetype:video " + text, srnamespace: 6, srlimit: 20, sroffset: skip, srprop: "" });
    return found.search.map((f) => f.pageid);
  });
  return films(ids);
}

/** Details of several films, in the order asked for. Only the ones that aren't cached yet are fetched, together. */
export async function films(ids) {
  const known = {};
  for (const id of ids) known[id] = await cache.get("film:" + id);
  const missing = ids.filter((id) => !known[id]);
  if (missing.length) {
    for (const film of await fetchFilms({ pageids: missing.join("|") })) {
      known[film.pageid] = film;
      await cache.set("film:" + film.pageid, film, 12 * HOUR);
    }
  }
  return ids.map((id) => known[id]).filter(Boolean);
}

/** One film. `fresh` goes past the cache, for links that have to be the latest. */
export async function film(pageid, fresh) {
  return (fresh ? await fetchFilms({ pageids: pageid }) : await films([pageid]))[0];
}

/** Films by the name of their file: how shows.json names its episodes. */
export async function byName(names) {
  return cache.use("names:" + (await util.sha256(names.join("|"))), 24 * HOUR, () => fetchFilms({ titles: names.join("|") }));
}

async function fetchFilms(which) {
  const found = await ask({
    ...which, prop: "videoinfo", viprop: "url|size|mime|derivatives|extmetadata", viurlwidth: 640,
    viextmetadatafilter: "ImageDescription|Artist|LicenseShortName|DateTimeOriginal|Categories",
  });
  const pages = (found.pages || []).filter((page) => page.videoinfo);
  return Promise.all(pages.map(toFilm));
}

/** Keeps what we use of an answer. An add-on has 1 MB on the device, and whole answers would fill that quickly. */
async function toFilm(page) {
  const info = page.videoinfo[0];
  const about = (field) => (info.extmetadata && info.extmetadata[field] ? String(info.extmetadata[field].value) : "");
  const name = page.title.replace(/^File:/, "").replace(/\.\w+$/, "");
  const year = (name + " " + about("DateTimeOriginal")).match(/\b(18[89]\d|19\d\d|20[0-4]\d)\b/);
  const versions = (info.derivatives || [])
    .filter((v) => /\.webm$/.test(v.transcodekey || ""))
    .map((v) => ({ key: v.transcodekey, height: v.height, url: clean(v.src), type: v.type }));
  // The uploaded file itself, when a phone or TV can play it.
  if (info.mime === "video/webm") versions.push({ key: "original", height: info.height, url: clean(info.url), type: info.mime, size: info.size });
  return {
    pageid: page.pageid,
    file: page.title,
    name: name.replace(/\s*\((18|19|20)\d\d\)/, "").trim(),
    year: year ? Number(year[1]) : null,
    poster: info.thumburl ? clean(info.thumburl) : null,
    minutes: Math.max(1, Math.round((info.duration || 0) / 60)),
    description: (await plain(about("ImageDescription"))).slice(0, 600),
    artist: (await plain(about("Artist"))).slice(0, 80),
    licence: about("LicenseShortName"),
    categories: about("Categories").split("|").slice(0, 20),
    versions,
  };
}

/** The subtitles people wrote for a film: [{ language, page }]. They're pages named "TimedText:<file>.<language>.srt". */
export async function subtitlePages(file) {
  const start = file.replace(/^File:/, "") + ".";
  return cache.use("subtitles:" + (await util.sha256(file)), 6 * HOUR, async () => {
    const found = await ask({ list: "allpages", apnamespace: 102, apprefix: start, aplimit: 100 });
    return found.allpages
      .map((p) => ({ page: p.title, language: p.title.slice("TimedText:".length + start.length).replace(/\.srt$/, "") }))
      .filter((s) => /^[a-z]{2,3}(-[a-z]+)?$/i.test(s.language));
  });
}

/** Where the text of one of those is, as an .srt file. */
export const subtitleUrl = (file, language) =>
  http.withQuery(API, { action: "timedtext", title: file, lang: language, trackformat: "srt" });

/** How often a film's page was opened in the last two months. */
export async function views(pageid) {
  return cache.use("views:" + pageid, 24 * HOUR, async () => {
    const page = ((await ask({ pageids: pageid, prop: "pageviews" })).pages || [])[0];
    return Object.values((page && page.pageviews) || {}).reduce((sum, day) => sum + (day || 0), 0);
  });
}

// Commons adds "?utm_source=…" to its links. They work without.
const clean = (url) => url.split("?")[0];

// Descriptions come as HTML. html.select reads it like a browser would; `text` is what's left without the tags.
async function plain(source) {
  if (!source.includes("<")) return source.trim();
  const body = await html.selectFirst(source, "body");
  return body ? body.text.trim() : "";
}

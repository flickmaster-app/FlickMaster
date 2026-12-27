// Commons demo: one add-on that uses nearly everything an add-on can do. Copy it, and take out what you don't need.
//
// How it works: FlickMaster asks questions, and each function of the object below answers one. A function you don't write
// is a question you don't answer; the manifest's "resources" says which ones you do. Every call starts fresh: a variable
// you set in one is gone in the next, so what you want to keep goes in `storage` or `cache`.
//
// `http`, `storage`, `cache`, `html`, `util` and `log` are always there. Your other files are imported, also .json ones.
import * as commons from "./api.js";
import shows from "./shows.json";

// Our ids look like "commons:179735223". The manifest's "idPrefixes" has "commons:", so we're only asked about our own
// titles. To offer video for every film, leave idPrefixes out and compare media.title and media.year with what you have.
const PREFIX = "commons:";
const toId = (pageid) => PREFIX + pageid;

/** The film a question is about. An episode has its own id, in `episodeId`. */
const pageOf = (media) => Number(String(media.episodeId || media.id || "").slice(PREFIX.length)) || null;

export default {
  // ---------------------------------------------------------------- Rows to browse, and search ("catalog")
  // request: { id, type, skip, search, genre }. `id` is one of the manifest's "catalogs". An empty list means no more.
  async catalog(request, ctx) {
    if (request.id === "shows") {
      if (request.skip) return [];
      return shows.map((s) => ({ id: s.id, type: "series", name: s.name, year: s.year, description: s.description }));
    }
    if (request.id === "again") return request.skip ? [] : (await playedBefore()).map(preview);
    const found = request.search
      ? await commons.search(request.search, request.skip)
      : await commons.inCategory(request.genre || ctx.settings.row, request.skip);
    return found.map(preview);
  },

  // ---------------------------------------------------------------- A title's page ("meta")
  // Only asked for titles without an IMDb or TMDB id. If you know one, put it in the row above as `imdbId` or `tmdbId`:
  // FlickMaster then fills in the page itself.
  async meta({ type, id }) {
    if (type === "series") {
      const show = shows.find((s) => s.id === id);
      if (!show) return null;
      const files = await commons.byName(show.episodes.map((e) => e.file));
      return {
        id, type, name: show.name, year: show.year, description: show.description,
        background: files[0] && files[0].poster,
        // Each episode's id comes back as media.episodeId when someone plays it.
        videos: show.episodes.flatMap((e, i) => {
          const film = files.find((f) => f.file === e.file);
          return film ? [{ id: toId(film.pageid), title: e.title, season: 1, episode: i + 1, thumbnail: film.poster, overview: film.description }] : [];
        }),
      };
    }
    const film = await commons.film(pageOf({ id }));
    if (!film) return null;
    return {
      ...preview(film),
      runtime: film.minutes,
      directors: film.artist ? [film.artist] : [],
      // A free licence usually asks for the maker's name and the licence to be shown.
      description: [film.description, "Licence: " + (film.licence || "see its page on Commons")].filter(Boolean).join("\n\n"),
    };
  },

  // ---------------------------------------------------------------- Video ("stream")
  // Step 1, when a title's page opens: what is there to play? Be quick here, and leave slow work for step 2.
  async streams(media, ctx) {
    const film = await commons.film(pageOf(media));
    if (!film) return []; // nothing found is an empty list, not an error
    const tallest = Number(ctx.settings.tallest) || 1080;
    const fits = film.versions.filter((v) => v.height <= tallest);
    log.info(film.name + ": " + fits.length + " of " + film.versions.length + " versions fit the settings"); // see "Recent activity"
    return fits
      .sort((a, b) => b.height - a.height)
      .map((v) => ({
        id: film.pageid + ":" + v.key, // the same every time, so the app can ask for this one again
        name: "Commons",
        title: film.name + (v.key === "original" ? " (as uploaded)" : ""),
        quality: v.height >= 2160 ? "2160p" : v.height >= 1080 ? "1080p" : v.height >= 720 ? "720p" : v.height >= 480 ? "480p" : v.height + "p",
        videoCodec: /vp9/.test(v.type) ? "VP9" : undefined,
        sizeBytes: v.size,
        // No `url`, so step 2 is asked for one. `data` is ours: anything we want to know there.
        data: { pageid: film.pageid, key: v.key },
        // If you have the final link already, give `url: "https://…"` and leave step 2 out.
      }));
  },

  // Step 2, just before it plays: the link itself. For links that expire, or that a server makes on request.
  async resolve(candidate, ctx) {
    const { pageid, key } = candidate.data;
    const film = await commons.film(pageid, true); // past the cache: an old link may be gone
    const version = film && film.versions.find((v) => v.key === key);
    if (!version) throw new Error("This version is no longer on Commons. Pick another one.");
    try {
      await rememberPlayed(film, ctx.settings.remember);
    } catch (e) {
      log.warn("Couldn't remember it:", e); // a full list is no reason not to play
    }
    return {
      url: version.url,
      mimeType: "video/webm",
      headers: commons.NAMED, // sent with every request for the video: a name here, for others a sign-in or a Referer
      // Also possible:
      //   expiresAt: Math.floor(Date.now() / 1000) + 3600     the app asks for a new link after that
      //   chapters: [{ title: "Opening", startMs: 0 }]
      //   subtitles: [{ url, language: "en" }]                ones that belong to this very file
    };
  },

  // ---------------------------------------------------------------- Subtitles ("subtitles")
  async subtitles(media, ctx) {
    const film = await commons.film(pageOf(media));
    if (!film) return [];
    const wanted = ctx.settings.languages || []; // a "multiselect" is a list
    return (await commons.subtitlePages(film.file))
      .filter((s) => !wanted.length || wanted.includes(s.language))
      .map((s) => ({
        language: s.language,
        format: "srt",
        releases: [film.name], // which version it was made for: helps the app pick the best one
        // Only the one that's picked needs its link. Handy when each download counts towards a daily limit.
        needsResolve: true,
        data: { file: film.file, language: s.language },
      }));
  },
  async resolveSubtitle(track) {
    return { url: commons.subtitleUrl(track.data.file, track.data.language), format: "srt", headers: commons.NAMED };
  },

  // ---------------------------------------------------------------- Scores ("ratings")
  // Commons has no scores, so this shows how often the page was viewed. With a real score, add `score` from 0 to 1.
  async ratings(media) {
    const pageid = pageOf(media);
    const views = pageid ? await commons.views(pageid) : 0;
    if (!views) return [];
    return [{ source: "Commons views", value: String(views), url: "https://commons.wikimedia.org/?curid=" + pageid }];
  },

  // ---------------------------------------------------------------- What's in it ("parents_guide")
  // Say only what you know. Here that's what people on Commons filed the film under; nothing filed means no answer.
  async parentsGuide(media) {
    const film = await commons.film(pageOf(media));
    const filed = (film ? film.categories : []).filter((c) => /violence|nudity|smoking|alcohol|war|racis/i.test(c));
    if (!filed.length) return null;
    return { source: "Categories on Commons", categories: [{ name: "Worth knowing", severity: "mild", items: filed }] };
  },

  // ---------------------------------------------------------------- Live TV ("live")
  // All channels at once; the app keeps them for a few hours. The page, the guide and the player are the app's.
  async channels(_, ctx) {
    if (!ctx.settings.channel) return { channels: [] };
    return {
      channels: [{
        id: "test-channel", // never change it: favourites are kept by it
        name: "Commons demo test",
        categories: ["Test"],
        languages: ["en"],
        needsResolve: true, // like a stream without a url: resolveChannel is asked each time someone watches
        data: { video: "x36xhzz" },
      }],
      // Have an M3U playlist already? `playlist: "https://…/channels.m3u"` in place of the list.
      // Know what's on? `guides: ["https://…/guide.xml.gz"]`, and a `guideId` for each channel.
    };
  },
  async resolveChannel(channel) {
    // A public test video, made for trying players with. Only the sites your code asks have to be in permissions.hosts.
    const id = channel.data.video;
    return { url: "https://test-streams.mux.dev/" + id + "/" + id + ".m3u8", mimeType: "application/x-mpegURL" };
  },
};

// ------------------------------------------------------------------ Shared by the functions above

/** A film as a card in a row. */
const preview = (film) => ({
  id: toId(film.pageid), type: "movie", name: film.name, year: film.year,
  poster: film.poster, background: film.poster, description: film.description,
});

// `storage` stays until you remove it, also when the add-on updates, and it goes when someone removes the add-on.
// The number `v` is for later: if a new version of your add-on keeps the list differently, it can tell an old list by it.
async function playedBefore() {
  const kept = await storage.get("played");
  return kept && kept.v === 1 ? kept.films : [];
}
async function rememberPlayed(film, allowed) {
  if (!allowed) return storage.remove("played");
  const card = { pageid: film.pageid, name: film.name, year: film.year, poster: film.poster, description: film.description.slice(0, 200) };
  const films = [card, ...(await playedBefore()).filter((f) => f.pageid !== film.pageid)].slice(0, 20);
  await storage.set("played", { v: 1, films });
}

// A site without an API, that builds its pages with JavaScript? Add "webview": true to "permissions", and read the page in
// a hidden browser. It's much slower than http, so use it only when nothing else works:
//   const titles = await web.use("https://example.com/films", async (page) => {
//     await page.waitFor(".film");
//     return page.evaluate(() => [...document.querySelectorAll(".film h2")].map((e) => e.textContent));
//   });

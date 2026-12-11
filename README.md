# Gandhi Sanchaya · गांधी संचय

Gandhian resources from many archives, in one place: books, manuscripts and letters, audio, film, photographs, stamps and articles about Mahatma Gandhi, for citizens, students and researchers. A static site on GitHub Pages; no backend.

- **Browse** by kind of material, search titles and authors, filter by source and language, order by year.
- **Sources** today: Internet Archive, Wikipedia (English, Hindi, Gujarati, Kannada, Tamil, Marathi, Bengali, Telugu, Malayalam), Wikisource and Wikimedia Commons, plus any collection a Gandhian organisation indexes.
- **Organisations** lists the ashrams, museums, trusts and archives that keep Gandhi's work, and how many of their items are indexed.

Only the title, a small picture, the year, author and language are shown; every item links to its own page at the source. Nothing is copied.

## How it works

`sources.json` lists every source. A GitHub Action (`.github/workflows/harvest.yml`) runs `scripts/harvest.mjs` every day and whenever `sources.json` changes. It reads each source and writes `data/catalog.json`, which the page loads. A source that fails is marked "not responding" on the Organisations tab and keeps its last items until it recovers.

Source kinds (`scripts/sources.mjs`):

| kind | reads | fields |
|------|-------|--------|
| `ia` | Internet Archive advanced search | `q` (search query) |
| `wiki` | any MediaWiki: Wikipedia, Wikisource, Commons | `site`, and one of `search`, `category`, `links`; `ns: 6` for Commons files |
| `list` | an organisation's CSV or JSON list | `url`; columns `title,url,type,year,creator,language,thumbnail` |

Every source also has `id`, `name`, `org`, `home`, optional `type` (`book, manuscript, audio, video, photo, stamp, article, other`) and `max`. Source data is treated as untrusted: text is stripped to plain text, links must be `http(s)`, and the page renders everything as text.

## Life & travels

`life.html` shows where Gandhi was, on a map and a timeline. It is the home page: `index.html` opens it when there is no `#tab` or search in the address, and the collection opens from the tabs (`#all`, `#book` and so on). Two files feed it:

- `data/milestones.json`, the main events of his life, written by hand. An event can carry a photo: add `"photo": "<Wikimedia Commons file name>"` (for example `"Marche sel.jpg"`). The page loads it from Commons at the size it needs and links to the file's page for its licence.
- `data/life.json`, built by `scripts/life.mjs` (Action `.github/workflows/life.yml`, monthly and when the script or the place list changes). It reads the OCR text of every public scan of *The Collected Works of Mahatma Gandhi* on Internet Archive and takes each document's header (number, title, place, date) as one dated event. When several scans of one volume exist, the one that yields the most dated documents is kept.

Places are matched against `data/places.json` (name, latitude, longitude, other spellings). The run log and `life.json`'s `unmatched` list name the places it could not match, most common first; add a line to `places.json` for each and they appear on the map at the next run. Test: `node test/life.test.mjs`.

The page has a year ruler (the needle stays in the middle and the years slide beneath it, as in the Karnata Sanchaya timeline, after [Palimpsest](https://github.com/bebhuvan/Palimpsest)), a map of that year and a row of story cards. The map is [Leaflet](https://leafletjs.com) (in `vendor/`) drawing outline files kept in `data/`, so it needs no tile server and no key: `world.geojson` (Natural Earth 1:50m land and borders, from the `world-atlas` package, rounded to 0.01°), and `india-boundary.geojson` and `south-asia-states.geojson` from Karnata Sanchaya (India's boundary as on the official map of India).

## On this day and share cards

`day.html` shows where Gandhi was and what he wrote on today's date (India time), with ‹ › and swipes to move a day. `scripts/today.mjs` (Action `.github/workflows/today.yml`, daily just after midnight in India) writes one small file per calendar day, `data/days/MM-DD.json`, from `data/life.json` and `data/milestones.json`: the life events of that date and up to six writings, one per year where it can, spread across his life, with OCR-garbled titles and double scans left out. It also writes `feed.xml` (RSS) and `feed.json` (JSON Feed) with the last seven days, for feed readers and for anyone posting the daily card to WhatsApp, X, Mastodon or Telegram by hand or with a bot. Test: `node test/today.test.mjs`.

Every entry is a share card with a short link:

| link | shows |
|------|-------|
| `day#04-06` | 6 April across his life; `#04-06/2` puts the third entry on the card |
| `day#1930-04-06` | one date, every writing of it (the life map's share links) |
| `day#c/<id>` | a catalogue item (photo, stamp, book…); the id is a hash of its link (`id.js`), and every card in the collection has a Share link |

Share uses the phone's share sheet with a 1080 × 1080 picture of the card (drawn on a canvas, so nothing is rendered on a server), and falls back to WhatsApp, Copy link and Download image. A picture from a site that does not allow it (no CORS) is left off the image.

Partners can paste a small card of the day into their own pages ("Embed on your site" copies this):

```html
<iframe src="https://sanchaya.github.io/gandhisanchaya/embed?lang=kn" width="360" height="420" style="border:1px solid #e8e8e8;border-radius:8px" loading="lazy"></iframe>
```

## Through the years

`photos.html` shows how Gandhi looked across his life, one dated photograph at a time, from a boy of seven in 1876 to his last fast in January 1948. Swipe, use ‹ ›, the arrow keys or the strip of years; `photos#1930` opens that year, and each photo links to its year on the life map. The list is `data/photos.json`, written by hand: the Wikimedia Commons file name, the date (year, or year-month or a full date when known), the place and a caption in English, Kannada and Hindi. The author and licence are read live from Commons, so they always match the file page. To add a photo, add a line in date order; test: `node test/photos.test.mjs`.

## TV and Radio

Every page has **TV** and **Radio** buttons in the header (`player.js`). They play the catalogue's video and audio items one after another, like a channel: today's line-up is a shuffle fixed for the India date (the same for everyone that day, new the next), a viewer tunes in somewhere in it, and each item plays all its parts before the next. Next skips; an item that will not play is skipped by itself.

- **TV** (`tv`) plays videos with now playing, a link to the item at its source, and the next six. If the browser will not start sound without a tap, it plays muted with a "Tap for sound" button.
- **Radio** opens a mini player at the foot of the page. It remembers the item and second (localStorage) and carries on from there on the next page; where the browser wants a tap first, the play button does it. Phones show it on the lock screen (Media Session).

Nothing is copied or harvested again: Internet Archive items are played from their own files (`archive.org/metadata/<id>` picks one format, in track order) and Commons files through `Special:FilePath`. Spoken pronunciations of the name and recordings about other Gandhis are kept off the air (`channel-core.js`). Test: `node test/channel.test.mjs`.

## Games

`games.html` has four games about Gandhi's life, in English, Kannada and Hindi: a ten-question quiz (which year, where, which came first), matching events to their years, a picture puzzle (swap the pieces of a photo until it is whole) and a crossword drawn fresh each time. Everything comes from two files, so every answer can be checked: after each answer a link opens that year on the life map.

- `data/milestones.json` gives the events. Each event carries its text in Kannada (`kn`) and Hindi (`hi`) as well; the life map shows them too. Any event with a `photo` becomes a picture puzzle.
- `data/games.json` gives Kannada and Hindi names for the places in the events, and the crossword words: the answer in each language, a clue in each language, and `d`, the date of the event in `milestones.json` it rests on.

Kannada and Hindi crosswords put one akshara in each square (a consonant cluster with its vowel sign, such as ತ್ಯಾ or त्या). The logic is in `games-core.js`; test: `node test/games.test.mjs`.

## News

The News tab shows reports about Gandhi from the press worldwide, and old newspapers. `news-sources.json` lists the news sources; `.github/workflows/news.yml` runs `scripts/news.mjs` every three hours and writes `data/news.json`.

| kind | reads |
|------|-------|
| `bing` | Bing News search RSS for one market, with thumbnails (`q`, `mkt`, `l`) |
| `gnews` | Google News search RSS for one edition and language (`q`, `hl`, `gl`, `ceid`, `l`) |
| `gdelt` | GDELT's monitor of world press in 65 languages (`q`, `timespan`) |
| `loc` | Library of Congress, Chronicling America US newspapers (`q`, `from`, `to`) |
| `gallica` | Bibliothèque nationale de France press issues (`q`, a CQL query) |
| `europeana` | Europeana newspapers (`q`; set an `EUROPEANA_KEY` repository secret to use your own free key instead of the shared demo key) |
| `ia` | Internet Archive scans, used for Gandhi's own journals (`q`) |

Sources marked `"old": true` are historical and are read afresh each run. Today's news piles up run after run, the same headline from two editions is shown once, and reports older than 60 days drop out. A headline must name Gandhi; headlines about other Gandhis, the rural jobs scheme, MG Road or places named after him are left out. Stories that come without a picture get the preview image their own page gives for sharing, where it has one. Test: `node test/news.test.mjs`.

## Scheduled updates (GitHub Actions)

| Workflow | When | Updates |
|----------|------|---------|
| `harvest.yml` | daily, and when `sources.json` or a script changes | `data/catalog.json`: every source, with fresh thumbnails |
| `news.yml` | every 3 hours | `data/news.json` |
| `life.yml` | monthly | `data/life.json`: the life map from the Collected Works |
| `today.yml` | daily, just after midnight in India | `data/days/`, `feed.xml`, `feed.json`: On this day |
| `check-links.yml` | weekly | `data/dead.json`: item pages, pictures and organisation sites that are gone; the page hides them |
| `add-collection.yml` | when an organisation opens an issue | `sources.json`, `orgs.json` |
| `add-org.yml` | when an organisation opens an "Add your organisation" issue | `orgs.json` |
| `orgs.yml` | weekly, and when `orgs.json` changes | `data/orgs.json` |
| `test.yml` | every push and pull request | runs all tests |

Each workflow writes only its own files and commits through `scripts/commit.sh`, which retries the push when another workflow pushed first, so they never overwrite each other. GitHub emails the repository owner when a scheduled run fails.

## Places to visit

The home map's "Places to visit" layer shows Gandhian ashrams, museums, archives and memorials. `data/visit-places.json` lists each by its English Wikipedia article and kind (`ashram`, `museum`, `archive`, `memorial`). `scripts/visit.mjs` (Action `visit.yml`, weekly and when the list changes) reads each one from Wikidata (names and descriptions in English, Kannada and Hindi, location, photo, website, Wikipedia links) into `data/visit.json`, then adds every Gandhi statue, memorial, museum, monument, park and garden in the world that Wikidata has with a location (things that commemorate Gandhi, statues that depict him, and memorials, museums, parks and gardens named after him). The map can show all of them or one kind at a time. To add a place, add a line to the list; a place whose Wikidata item has no location is skipped and named in the run log. Test: `node test/visit.test.mjs`.

## Takedown requests

The `takedown` page explains how rights holders ask for an entry to be removed: the public [Takedown request](https://github.com/sanchaya/gandhisanchaya/issues/new?template=takedown.yml) issue form, or an email address (set `EMAIL` in `takedown.html`). A maintainer reviews each request and adds the links to `data/blocklist.json`:

```json
[{ "url": "https://archive.org/details/some-item", "issue": 42, "date": "2026-12-08" }]
```

An entry matches that exact link, or every link that starts with it when it ends in `*`. The collection and news harvesters drop listed links before writing, and pushing the file re-runs both, so the entry disappears within minutes and stays out of every later update.

## Gandhi's newspapers

`papers.html` (at `/papers`, e.g. `papers#young-india/1925`) shows the papers Gandhi founded or edited: Indian Opinion, Young India, Navajivan (Gujarati and Hindi), Harijan, Harijan Sevak and Harijanbandhu. `scripts/papers.mjs` searches Internet Archive for each paper's scans every week (`.github/workflows/papers.yml`) and writes `data/papers.json`. Each paper is defined in that script with its names in three languages, its years and a link to all its issues on the Gandhi Heritage Portal, which has no API. A scan is counted only when its title starts with the paper's name followed by a volume, number or date, because many books carry the same words. Test: `node test/papers.test.mjs`.

## Index a collection

Gandhian organisations open an [Index your collection](https://github.com/sanchaya/gandhisanchaya/issues/new?template=add-collection.yml) issue. The `add-collection.yml` workflow validates it, reads the collection once, adds it to `sources.json` and the organisation to `orgs.json`, replies and closes the issue. To remove a source, delete its line from `sources.json`.

Organisations without a collection open an [Add your organisation](https://github.com/sanchaya/gandhisanchaya/issues/new?template=add-organisation.yml) issue (label `org-submission`); `add-org.yml` adds them to `orgs.json`. You can also add a line to `orgs.json` by hand: `name`, `country`, `state`, `district`, `place`, and optionally `url`, `about` and `wiki` (its English Wikipedia title, so Wikidata fills in Kannada and Hindi names).

The Organisations tab reads `data/orgs.json`, which `orgs.yml` builds weekly (and whenever `orgs.json` changes) with `scripts/orgs.mjs`: the `orgs.json` list plus every organisation on Wikidata that Gandhi founded or that is named after him, each placed by country, state and district. Kannada and Hindi place names come from `data/regions.json`, then from Wikidata.

## Languages

The interface is in English, Kannada and Hindi. All of its words are in `i18n/en.json`, `i18n/kn.json` and `i18n/hi.json`; any page can use them through `i18n/i18n.js` (`data-i18n` attributes in HTML, `t('key')` in scripts). A key missing from a language falls back to English. To correct a translation, edit that file; to add a language, copy `en.json`, translate it and add the code to `LANGS` in `i18n.js`. `node test/i18n.test.mjs` checks that every file has the same keys. The Kannada and Hindi text is a first draft that needs review by native speakers.

Run locally: `node scripts/harvest.mjs && python3 -m http.server`, then open http://localhost:8000. Gather only some sources: `node scripts/harvest.mjs wp-en ia-cwmg`. Test: `node test/harvest.test.mjs && node test/news.test.mjs && node test/i18n.test.mjs` (Node 22).

A collaborative initiative of [Servants of Knowledge](https://servantsofknowledge.in) and [Sanchaya](https://sanchaya.org). The project idea came from N Vishu kumar; the portal was conceived by Omshivaprakash. With thanks to the many people and organisations who have helped.

The host organisation will be credited here and in the site footer: set `footer_host` in each `i18n/*.json` file, for example `" · Hosted by <a href=\"https://…\">Name</a>"`.

## Licence

The site's design, interface text and translations are released under the [Creative Commons Attribution-ShareAlike 4.0 International licence (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/); see [LICENSE](LICENSE). Reuse and adapt them freely, with credit to Gandhi Sanchaya, a collaborative initiative of Servants of Knowledge and Sanchaya, and share what you make from them under the same licence.

The code (scripts, workflows, JavaScript and CSS) is under the MIT licence; see [LICENSE-CODE](LICENSE-CODE).

This covers only Gandhi Sanchaya's own work. The books, letters, recordings, films, photographs and stamps it links to belong to their owners and keep their own licences at their sources; check the source before reusing one. `vendor/leaflet` keeps its own BSD-2-Clause licence.

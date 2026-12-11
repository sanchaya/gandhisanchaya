import assert from 'node:assert/strict';
import { day, newsItem, rssItems, pagePicture, gdeltItems, locItems, gallicaItems, europeanaItems, build } from '../scripts/news.mjs';

const now = { l: 'en' }, old = { old: true };
assert.equal(day('Mon, 08 Dec 2026 06:30:00 GMT'), '2026-12-08');
assert.equal(day('20261208T103000Z'), '2026-12-08');
assert.equal(day('1930-03-12'), '1930-03-12');
assert.equal(day('1930'), '1930');
assert.equal(day(''), undefined);
assert.equal(day('Le Temps 12'), undefined, 'no guessing');
assert.equal(day('Dziennik 1937.04.04 R.79'), '1937-04-04');

// Other Gandhis, the jobs scheme and MG Road stay out of today's news, not out of old papers
assert.equal(newsItem({ t: 'Rahul Gandhi at rally', u: 'https://n.in/1' }, now), null);
assert.equal(newsItem({ t: 'MGNREGA funds released', u: 'https://n.in/2' }, now), null);
assert.equal(newsItem({ t: 'Traffic on MG Road', u: 'https://n.in/3' }, now), null);
assert.equal(newsItem({ t: 'राहुल गांधी ने कहा', u: 'https://n.in/4' }, now), null);
assert.equal(newsItem({ t: 'ராகுல் காந்தி மீதான வழக்கு', u: 'https://n.in/4t' }, now), null);
assert.equal(newsItem({ t: 'Gandhi and Sanjay', u: 'https://n.in/5' }, old).h, 1);
assert.equal(newsItem({ t: 'x', u: 'javascript:alert(1)' }, now), null);
assert.equal(newsItem({ t: 'Om Birla inaugurates batch', u: 'https://n.in/7' }, now), null, 'headline must name Gandhi');
assert.equal(newsItem({ t: 'महात्मा गांधी स्कूल में शिविर', u: 'https://n.in/8' }, now), null, 'named-after places are not news about him');
assert.ok(newsItem({ t: 'ಗಾಂಧೀಜಿ ಕನಸಿನ ಗ್ರಾಮ ಸ್ವರಾಜ್ಯ', u: 'https://n.in/9' }, now));
assert.deepEqual(newsItem({ t: 'Gandhi’s Sabarmati Ashram reopens', u: 'https://n.in/6' }, now, '2026-12-08'), { t: 'Gandhi’s Sabarmati Ashram reopens', u: 'https://n.in/6', k: 'news', d: '2026-12-08', y: 2026, w: 'n.in' });

const rss = `<rss><channel><title>x</title><item><title><![CDATA[Gandhi Jayanti &amp; peace march - The Hindu]]></title><link>https://news.google.com/rss/articles/ABC?oc=5</link><pubDate>Sun, 07 Dec 2026 10:00:00 GMT</pubDate><source url="https://www.thehindu.com">The Hindu</source></item><item><title>Sonia Gandhi speaks - X</title><link>https://n.in/s</link></item></channel></rss>`;
assert.deepEqual(rssItems(rss, { l: 'en' }), [{ t: 'Gandhi Jayanti & peace march', u: 'https://news.google.com/rss/articles/ABC?oc=5', k: 'news', c: 'The Hindu', l: 'English', d: '2026-12-07', y: 2026, w: 'thehindu.com' }]);

const bingRss = `<rss xmlns:News="https://www.bing.com/news/search?q=x&amp;format=rss"><channel><item><title>Gandhi statue unveiled in Durban</title><link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;tid=1&amp;url=https%3a%2f%2fwww.iol.co.za%2fnews%2fgandhi&amp;c=1&amp;mkt=en-za</link><pubDate>Mon, 08 Dec 2026 07:00:00 GMT</pubDate><News:Source>IOL</News:Source><News:Image>http://www.bing.com/th?id=OVFT.abc&amp;pid=News</News:Image></item></channel></rss>`;
assert.deepEqual(rssItems(bingRss, { l: 'en' }), [{ t: 'Gandhi statue unveiled in Durban', u: 'https://www.iol.co.za/news/gandhi', k: 'news', i: 'https://www.bing.com/th?id=OVFT.abc&pid=News', c: 'IOL', l: 'English', d: '2026-12-08', y: 2026, w: 'iol.co.za' }]);
assert.equal(pagePicture('<meta name="x" content="y"><meta content="/img/a.jpg?w=1&amp;h=2" property="og:image">', 'https://p.in/story/1'), 'https://p.in/img/a.jpg?w=1&h=2');
assert.equal(pagePicture(`<meta name='twitter:image' content='https://c.in/t.png'>`, 'https://p.in/'), 'https://c.in/t.png');
assert.equal(pagePicture('<meta property="og:image" content="javascript:alert(1)">', 'https://p.in/'), undefined);

assert.deepEqual(gdeltItems({ articles: [{ url: 'https://lemonde.fr/a', title: 'Gandhi, la non-violence', seendate: '20261208T103000Z', socialimage: '', domain: 'lemonde.fr', language: 'French', sourcecountry: 'France' }] }, {}),
  [{ t: 'Gandhi, la non-violence', u: 'https://lemonde.fr/a', k: 'news', c: 'lemonde.fr · France', l: 'French', d: '2026-12-08', y: 2026, w: 'lemonde.fr' }]);

assert.deepEqual(locItems({ results: [{ title: 'Image 2 of Evening star. March 12, 1930, Page 2', url: 'https://www.loc.gov/resource/sn83045462/1930-03-12/ed-1/?sp=2', date: '1930-03-12', partof_title: ['Evening star'], language: ['english'], image_url: ['//tile.loc.gov/x.jpg'] }] }, old),
  [{ t: 'Evening star. March 12, 1930, Page 2', u: 'https://www.loc.gov/resource/sn83045462/1930-03-12/ed-1/?sp=2', k: 'news', i: 'https://tile.loc.gov/x.jpg', c: 'Evening star', l: 'English', d: '1930-03-12', y: 1930, h: 1 }]);

const sru = `<srw:searchRetrieveResponse><srw:records><srw:record><srw:recordData><oai_dc:dc><dc:date>1931-09-12</dc:date><dc:identifier>https://gallica.bnf.fr/ark:/12148/bpt6k1</dc:identifier><dc:language>fre</dc:language><dc:title>Le Petit Parisien</dc:title></oai_dc:dc></srw:recordData></srw:record></srw:records></srw:searchRetrieveResponse>`;
assert.deepEqual(gallicaItems(sru, old), [{ t: 'Le Petit Parisien', u: 'https://gallica.bnf.fr/ark:/12148/bpt6k1', k: 'news', i: 'https://gallica.bnf.fr/ark:/12148/bpt6k1.thumbnail', l: 'French', d: '1931-09-12', y: 1931, h: 1 }]);

assert.equal(europeanaItems({ items: [{ title: ['Neue Freie Presse 1931.04.04'], guid: 'https://www.europeana.eu/item/9200300/x', language: ['de'], dataProvider: ['ÖNB'] }] }, old)[0].d, '1931-04-04', 'date from the title when none is given');

// Build: today's news piles up and ages out; duplicate headlines collapse; old papers are replaced or kept on failure
const srcs = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'o', name: 'O', old: true }];
const prev = { items: [
  { t: 'Earlier Gandhi story', u: 'https://x/1', k: 'news', d: '2026-12-01', s: 'a' },
  { t: 'Stale Gandhi story', u: 'https://x/2', k: 'news', d: '2026-09-01', s: 'a' },
  { t: 'Paper 1931', u: 'https://x/o', k: 'news', d: '1931', h: 1, s: 'o' }] };
const out = build(srcs, { a: [{ t: 'New Gandhi story', u: 'https://x/3', k: 'news', d: '2026-12-08' }], b: [{ t: 'new GANDHI story', u: 'https://y/3', k: 'news', d: '2026-12-08', i: 'https://y/p.jpg' }], o: new Error('HTTP 503') }, prev, Date.parse('2026-12-08'));
assert.deepEqual(out.items.map(i => i.u), ['https://y/3', 'https://x/1', 'https://x/o'], 'the copy with a picture wins');
assert.deepEqual(out.sources.map(s => [s.id, s.n, s.ok]), [['a', 1, true], ['b', 1, true], ['o', 1, false]]);
console.log('ok');

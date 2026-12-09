// The newspapers Gandhi founded or edited: scans on Internet Archive, by paper and year, into data/papers.json
// for papers.html. Every issue is also on the Gandhi Heritage Portal, which has no API, so each paper links there.
// A paper whose search fails keeps the scans it had. Run: node scripts/papers.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { READERS } from './sources.mjs';

// The title starts with the paper's name followed by a volume, number, year or date, or nothing at all: many books,
// reports and even a record label carry these words ("Harijan" above all) without being the paper.
const named = names => { const re = new RegExp(`^(the\\s+)?(${names})\\s*([,.:(\\-]|vol|no\\.?\\s*\\d|pustak|ank|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d|\\d|[०-९૦-૯]|$)`, 'i'); return t => re.test(t); };
const NAVAJIVAN = 'title:(navajivan OR navjivan OR नवजीवन OR નવજીવન)'; // one search; the language sorts Gujarati from Hindi
const GHP = id => `https://www.gandhiheritageportal.org/journals/${id}`;
// is: does an Internet Archive title (and language) belong to this paper.
export const PAPERS = [
  { id: 'indian-opinion', from: 1903, to: 1961, lang: 'English, Gujarati', place: 'Durban · Phoenix Settlement',
    name: { en: 'Indian Opinion', kn: 'ಇಂಡಿಯನ್ ಒಪೀನಿಯನ್', hi: 'इंडियन ओपिनियन' },
    about: { en: 'The weekly Gandhi founded in Durban in 1903 and printed at Phoenix Settlement: the paper of satyagraha in South Africa.',
      kn: 'ಗಾಂಧೀಜಿ 1903ರಲ್ಲಿ ಡರ್ಬನ್‌ನಲ್ಲಿ ಆರಂಭಿಸಿ ಫೀನಿಕ್ಸ್ ವಸಾಹತಿನಲ್ಲಿ ಮುದ್ರಿಸಿದ ವಾರಪತ್ರಿಕೆ: ದಕ್ಷಿಣ ಆಫ್ರಿಕಾದ ಸತ್ಯಾಗ್ರಹದ ಪತ್ರಿಕೆ.',
      hi: 'गांधीजी ने 1903 में डरबन में शुरू किया और फ़ीनिक्स आश्रम में छापा साप्ताहिक: दक्षिण अफ़्रीका के सत्याग्रह का पत्र।' },
    ghp: [['Part 1', GHP('Mg=='), 604], ['Part 2', GHP('MzU='), 1525]],
    q: 'title:("indian opinion") OR collection:(IndianOpinion)', is: t => named('indian\\s+opinion')(t) || /^opinion,\s*vol/i.test(t) }, // the IndianOpinion collection titles issues "Opinion, Vol20, No. 35"
  { id: 'young-india', from: 1919, to: 1932, lang: 'English', place: 'Bombay · Ahmedabad',
    name: { en: 'Young India', kn: 'ಯಂಗ್ ಇಂಡಿಯಾ', hi: 'यंग इंडिया' },
    about: { en: 'The English weekly Gandhi edited from 1919 to 1932, the voice of non-cooperation and the Salt March.',
      kn: 'ಗಾಂಧೀಜಿ 1919ರಿಂದ 1932ರವರೆಗೆ ಸಂಪಾದಿಸಿದ ಇಂಗ್ಲಿಷ್ ವಾರಪತ್ರಿಕೆ: ಅಸಹಕಾರ ಮತ್ತು ಉಪ್ಪಿನ ಸತ್ಯಾಗ್ರಹದ ದನಿ.',
      hi: 'गांधीजी द्वारा 1919 से 1932 तक संपादित अंग्रेज़ी साप्ताहिक: असहयोग और नमक सत्याग्रह की आवाज़।' },
    ghp: [['', GHP('Mw=='), 625]],
    q: 'title:("young india")', is: t => named('young\\s+india')(t) && !/interpretation/i.test(t) }, // not Lajpat Rai's book of that name
  { id: 'navajivan', from: 1919, to: 1932, lang: 'Gujarati', place: 'Ahmedabad',
    name: { en: 'Navajivan', kn: 'ನವಜೀವನ', hi: 'नवजीवन', native: 'નવજીવન' },
    about: { en: 'Gandhi’s Gujarati weekly from 1919, read across Gujarat’s towns and villages.',
      kn: '1919ರಿಂದ ಗಾಂಧೀಜಿಯವರ ಗುಜರಾತಿ ವಾರಪತ್ರಿಕೆ, ಗುಜರಾತಿನ ಊರು ಹಳ್ಳಿಗಳಲ್ಲಿ ಓದಲ್ಪಟ್ಟಿತು.',
      hi: '1919 से गांधीजी का गुजराती साप्ताहिक, गुजरात के कस्बों और गाँवों में पढ़ा गया।' },
    ghp: [['', GHP('NQ=='), 643]],
    q: NAVAJIVAN, is: (t, l) => (named('nava?jivan|navjivan|નવજીવન')(t) || /^nava?jivan ane satya/i.test(t)) && l !== 'Hindi' }, // Navajivan ane Satya: the monthly Gandhi took over and made Navajivan
  { id: 'navajivan-hindi', from: 1921, to: 1932, lang: 'Hindi', place: 'Ahmedabad',
    name: { en: 'Hindi Navajivan', kn: 'ಹಿಂದಿ ನವಜೀವನ', hi: 'हिंदी नवजीवन' },
    about: { en: 'The Hindi edition of Navajivan, from 1921.', kn: '1921ರಿಂದ ನವಜೀವನದ ಹಿಂದಿ ಆವೃತ್ತಿ.', hi: '1921 से नवजीवन का हिंदी संस्करण।' },
    ghp: [['', GHP('NDU='), 364]],
    q: NAVAJIVAN, is: (t, l) => named('hindi\\s+nava?jivan|hindi\\s+navjivan|नवजीवन')(t) || (named('nava?jivan')(t) && l === 'Hindi') },
  { id: 'harijan', from: 1933, to: 1956, lang: 'English', place: 'Poona · Ahmedabad',
    name: { en: 'Harijan', kn: 'ಹರಿಜನ', hi: 'हरिजन' },
    about: { en: 'The English weekly Gandhi started in 1933 against untouchability; he wrote for it until 1948.',
      kn: 'ಅಸ್ಪೃಶ್ಯತೆಯ ವಿರುದ್ಧ ಗಾಂಧೀಜಿ 1933ರಲ್ಲಿ ಆರಂಭಿಸಿದ ಇಂಗ್ಲಿಷ್ ವಾರಪತ್ರಿಕೆ; 1948ರವರೆಗೆ ಅದಕ್ಕೆ ಬರೆದರು.',
      hi: 'छुआछूत के विरुद्ध गांधीजी ने 1933 में शुरू किया अंग्रेज़ी साप्ताहिक; 1948 तक वे इसमें लिखते रहे।' },
    ghp: [['', GHP('NA=='), 955]],
    q: 'title:(harijan)', is: t => named('harijan')(t) || /^hindswaraj\.harijan/i.test(t) },
  { id: 'harijan-sevak', from: 1933, to: 1956, lang: 'Hindi', place: 'Delhi · Ahmedabad',
    name: { en: 'Harijan Sevak', kn: 'ಹರಿಜನ ಸೇವಕ', hi: 'हरिजन सेवक' },
    about: { en: 'The Hindi Harijan, from 1933.', kn: '1933ರಿಂದ ಹಿಂದಿ ಹರಿಜನ.', hi: '1933 से हिंदी हरिजन।' },
    ghp: [['', GHP('MQ=='), 769]],
    q: 'title:("harijan sevak" OR "harijan sewak" OR "हरिजन सेवक")', is: named('harijan[\\s-]*se[wv]ak|हरिजन\\s*सेवक') },
  { id: 'harijanbandhu', from: 1933, to: 1956, lang: 'Gujarati', place: 'Ahmedabad',
    name: { en: 'Harijanbandhu', kn: 'ಹರಿಜನಬಂಧು', hi: 'हरिजनबंधु', native: 'હરિજનબંધુ' },
    about: { en: 'The Gujarati Harijan, from 1933.', kn: '1933ರಿಂದ ಗುಜರಾತಿ ಹರಿಜನ.', hi: '1933 से गुजराती हरिजन।' },
    ghp: [['', GHP('Ng=='), 947]],
    q: 'title:(harijanbandhu OR "harijan bandhu" OR હરિજનબંધુ OR "હરિજન બંધુ")', is: named('harijan[\\s-]*bandhu|હરિજન\\s*બંધુ') },
];

// Pure: a paper's scans, oldest first, each once. The year is the first one in the title, else the archive's date, and
// only within the paper's years: other dates are mostly reprints or scanning dates, and those scans show as undated.
export function scans(items, p) {
  const seen = new Set(), ok = y => (y >= p.from && y <= p.to ? +y : undefined);
  return items.filter(i => p.is(i.t, i.l) && !seen.has(i.u) && seen.add(i.u))
    .map(({ t, u, i, y, l }) => ({ t, u, ...(i && { i }), y: ok(/\b(1[89]\d\d)\b/.exec(t)?.[1]) || ok(y), ...(l && { l }) }))
    .map(x => (x.y ? x : (delete x.y, x)))
    .sort((a, b) => (a.y || 9999) - (b.y || 9999) || a.t.localeCompare(b.t, 'en', { numeric: true }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prev = JSON.parse(await readFile('data/papers.json', 'utf8').catch(() => '{}'));
  const papers = [];
  for (const { q, is, ...p } of PAPERS) {
    let items;
    try {
      const found = await READERS.ia({ q: `(${q}) AND mediatype:texts AND NOT collection:(tvarchive)`, max: 2000 });
      items = scans(found, { ...p, is });
      const left = found.filter(i => !is(i.t, i.l)).slice(0, 8).map(i => i.t);
      console.log(`${p.id}: ${items.length} of ${found.length}${left.length ? ` · left out e.g. ${left.join(' | ')}` : ''}`);
      if (!items.length) throw new Error('no scans found'); // a changed search should not empty the page
    } catch (e) {
      items = scans(prev.papers?.find(x => x.id === p.id)?.items || [], { ...p, is }); // checked again: the rules may have changed
      console.log(`${p.id}: FAILED ${e.message}, kept ${items.length}`);
    }
    papers.push({ ...p, items });
  }
  await writeFile('data/papers.json', JSON.stringify({ updated: new Date().toISOString(), papers }).replace(/\},\{"t"/g, '},\n{"t"') + '\n');
}

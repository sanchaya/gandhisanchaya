// The newspapers Gandhi founded or edited: scans on Internet Archive, by paper and year, into data/papers.json
// for papers.html. Every issue is also on the Gandhi Heritage Portal, which has no API, so each paper links there.
// A paper whose search fails keeps the scans it had. Run: node scripts/papers.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { READERS } from './sources.mjs';

const GHP = id => `https://www.gandhiheritageportal.org/journals/${id}`;
// is: does an Internet Archive title (and language) belong to this paper. Titles must start with the paper's name,
// because many books carry these words ("Harijan" above all) without being the paper.
export const PAPERS = [
  { id: 'indian-opinion', from: 1903, to: 1961, lang: 'English, Gujarati', place: 'Durban · Phoenix Settlement',
    name: { en: 'Indian Opinion', kn: 'ಇಂಡಿಯನ್ ಒಪೀನಿಯನ್', hi: 'इंडियन ओपिनियन' },
    about: { en: 'The weekly Gandhi founded in Durban in 1903 and printed at Phoenix Settlement: the paper of satyagraha in South Africa.',
      kn: 'ಗಾಂಧೀಜಿ 1903ರಲ್ಲಿ ಡರ್ಬನ್‌ನಲ್ಲಿ ಆರಂಭಿಸಿ ಫೀನಿಕ್ಸ್ ವಸಾಹತಿನಲ್ಲಿ ಮುದ್ರಿಸಿದ ವಾರಪತ್ರಿಕೆ: ದಕ್ಷಿಣ ಆಫ್ರಿಕಾದ ಸತ್ಯಾಗ್ರಹದ ಪತ್ರಿಕೆ.',
      hi: 'गांधीजी ने 1903 में डरबन में शुरू किया और फ़ीनिक्स आश्रम में छापा साप्ताहिक: दक्षिण अफ़्रीका के सत्याग्रह का पत्र।' },
    ghp: [['Part 1', GHP('Mg=='), 604], ['Part 2', GHP('MzU='), 1525]],
    q: 'title:("indian opinion")', is: t => /^(the\s+)?indian\s+opinion\b/i.test(t) },
  { id: 'young-india', from: 1919, to: 1932, lang: 'English', place: 'Bombay · Ahmedabad',
    name: { en: 'Young India', kn: 'ಯಂಗ್ ಇಂಡಿಯಾ', hi: 'यंग इंडिया' },
    about: { en: 'The English weekly Gandhi edited from 1919 to 1932, the voice of non-cooperation and the Salt March.',
      kn: 'ಗಾಂಧೀಜಿ 1919ರಿಂದ 1932ರವರೆಗೆ ಸಂಪಾದಿಸಿದ ಇಂಗ್ಲಿಷ್ ವಾರಪತ್ರಿಕೆ: ಅಸಹಕಾರ ಮತ್ತು ಉಪ್ಪಿನ ಸತ್ಯಾಗ್ರಹದ ದನಿ.',
      hi: 'गांधीजी द्वारा 1919 से 1932 तक संपादित अंग्रेज़ी साप्ताहिक: असहयोग और नमक सत्याग्रह की आवाज़।' },
    ghp: [['', GHP('Mw=='), 625]],
    q: 'title:("young india")', is: t => /^(the\s+)?young\s+india\b/i.test(t) && !/letters written for the pall mall/i.test(t) },
  { id: 'navajivan', from: 1919, to: 1932, lang: 'Gujarati', place: 'Ahmedabad',
    name: { en: 'Navajivan', kn: 'ನವಜೀವನ', hi: 'नवजीवन', native: 'નવજીવન' },
    about: { en: 'Gandhi’s Gujarati weekly from 1919, read across Gujarat’s towns and villages.',
      kn: '1919ರಿಂದ ಗಾಂಧೀಜಿಯವರ ಗುಜರಾತಿ ವಾರಪತ್ರಿಕೆ, ಗುಜರಾತಿನ ಊರು ಹಳ್ಳಿಗಳಲ್ಲಿ ಓದಲ್ಪಟ್ಟಿತು.',
      hi: '1919 से गांधीजी का गुजराती साप्ताहिक, गुजरात के कस्बों और गाँवों में पढ़ा गया।' },
    ghp: [['', GHP('NQ=='), 643]],
    q: 'title:(navajivan OR navjivan OR નવજીવન)', is: (t, l) => /^(nava?jivan\b|navjivan\b|નવજીવન)/i.test(t) && l !== 'Hindi' },
  { id: 'navajivan-hindi', from: 1921, to: 1932, lang: 'Hindi', place: 'Ahmedabad',
    name: { en: 'Hindi Navajivan', kn: 'ಹಿಂದಿ ನವಜೀವನ', hi: 'हिंदी नवजीवन' },
    about: { en: 'The Hindi edition of Navajivan, from 1921.', kn: '1921ರಿಂದ ನವಜೀವನದ ಹಿಂದಿ ಆವೃತ್ತಿ.', hi: '1921 से नवजीवन का हिंदी संस्करण।' },
    ghp: [['', GHP('NDU='), 364]],
    q: 'title:(नवजीवन OR (navajivan AND language:(hin OR hindi)))', is: (t, l) => /^नवजीवन/.test(t) || (/^nava?jivan\b/i.test(t) && l === 'Hindi') },
  { id: 'harijan', from: 1933, to: 1956, lang: 'English', place: 'Poona · Ahmedabad',
    name: { en: 'Harijan', kn: 'ಹರಿಜನ', hi: 'हरिजन' },
    about: { en: 'The English weekly Gandhi started in 1933 against untouchability; he wrote for it until 1948.',
      kn: 'ಅಸ್ಪೃಶ್ಯತೆಯ ವಿರುದ್ಧ ಗಾಂಧೀಜಿ 1933ರಲ್ಲಿ ಆರಂಭಿಸಿದ ಇಂಗ್ಲಿಷ್ ವಾರಪತ್ರಿಕೆ; 1948ರವರೆಗೆ ಅದಕ್ಕೆ ಬರೆದರು.',
      hi: 'छुआछूत के विरुद्ध गांधीजी ने 1933 में शुरू किया अंग्रेज़ी साप्ताहिक; 1948 तक वे इसमें लिखते रहे।' },
    ghp: [['', GHP('NA=='), 955]],
    q: 'title:(harijan)', is: t => /^(the\s+)?harijan\b(?![\s-]*(se[wv]ak|bandhu|sangh))/i.test(t) || /^hindswaraj\.harijan/i.test(t) },
  { id: 'harijan-sevak', from: 1933, to: 1956, lang: 'Hindi', place: 'Delhi · Ahmedabad',
    name: { en: 'Harijan Sevak', kn: 'ಹರಿಜನ ಸೇವಕ', hi: 'हरिजन सेवक' },
    about: { en: 'The Hindi Harijan, from 1933.', kn: '1933ರಿಂದ ಹಿಂದಿ ಹರಿಜನ.', hi: '1933 से हिंदी हरिजन।' },
    ghp: [['', GHP('MQ=='), 769]],
    q: 'title:("harijan sevak" OR "harijan sewak" OR "हरिजन सेवक")', is: t => /^(harijan[\s-]*se[wv]ak|हरिजन\s*सेवक)/i.test(t) && !/sangh/i.test(t) },
  { id: 'harijanbandhu', from: 1933, to: 1956, lang: 'Gujarati', place: 'Ahmedabad',
    name: { en: 'Harijanbandhu', kn: 'ಹರಿಜನಬಂಧು', hi: 'हरिजनबंधु', native: 'હરિજનબંધુ' },
    about: { en: 'The Gujarati Harijan, from 1933.', kn: '1933ರಿಂದ ಗುಜರಾತಿ ಹರಿಜನ.', hi: '1933 से गुजराती हरिजन।' },
    ghp: [['', GHP('Ng=='), 947]],
    q: 'title:(harijanbandhu OR "harijan bandhu" OR હરિજનબંધુ OR "હરિજન બંધુ")', is: t => /^(harijan[\s-]*bandhu|હરિજન\s*બંધુ)/i.test(t) },
];

// Pure: a paper's scans, oldest first, each once. Scans dated outside the paper's years keep no year (often a reprint date).
export function scans(items, p) {
  const seen = new Set();
  return items.filter(i => p.is(i.t, i.l) && !seen.has(i.u) && seen.add(i.u))
    .map(({ t, u, i, y, l }) => ({ t, u, ...(i && { i }), ...(y >= p.from && y <= p.to && { y }), ...(l && { l }) }))
    .sort((a, b) => (a.y || 9999) - (b.y || 9999) || a.t.localeCompare(b.t, 'en', { numeric: true }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prev = JSON.parse(await readFile('data/papers.json', 'utf8').catch(() => '{}'));
  const papers = [];
  for (const { q, is, ...p } of PAPERS) {
    let items;
    try {
      const found = await READERS.ia({ q: `${q} AND mediatype:texts AND NOT collection:(tvarchive)`, max: 2000 });
      items = scans(found, { ...p, is });
      if (!items.length) throw new Error('no scans found'); // a changed search should not empty the page
      const left = found.filter(i => !is(i.t, i.l)).slice(0, 8).map(i => i.t);
      console.log(`${p.id}: ${items.length} of ${found.length}${left.length ? ` · left out e.g. ${left.join(' | ')}` : ''}`);
    } catch (e) {
      items = prev.papers?.find(x => x.id === p.id)?.items || [];
      console.log(`${p.id}: FAILED ${e.message}, kept ${items.length}`);
    }
    papers.push({ ...p, items });
  }
  await writeFile('data/papers.json', JSON.stringify({ updated: new Date().toISOString(), papers }).replace(/\},\{"t"/g, '},\n{"t"') + '\n');
}

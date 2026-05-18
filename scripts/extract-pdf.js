// Parse 國中2000字 PDF into structured JSON.
// Output: data/words-raw.json
//
// PDF layout: 4-column page; pdf-parse flattens to text with column wraps,
// so we tokenize and run a small state machine driven by POS markers.
//
// The source PDF has a few typos/quirks that we patch before parsing:
//   - "prop." used instead of "pron." (word: either)
//   - some entries miss the period after the POS marker (cross, crowd)
//   - some entries have parenthesised optional suffixes: backward(s), forward(s)
//   - one entry ("foggy") is missing a POS marker entirely

import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const PDF_PATH = new URL('../國中2000字-依字母序1(列印版).pdf', import.meta.url);
const OUT_PATH = new URL('../data/words-raw.json', import.meta.url);

const POS_TOKENS = new Set(['n.', 'v.', 'adj.', 'adv.', 'prep.', 'conj.', 'pron.', 'aux.']);

const isPosToken = (t) => POS_TOKENS.has(t);
const isChapterMarker = (t) => /^[A-Z]$/.test(t);
// Allow trailing period for titles like "Mr."; allow curly apostrophes (o'clock).
const isEnglishWord = (t) => /^[A-Za-z][A-Za-z'‘’‐-―-]*\.?$/.test(t) && !POS_TOKENS.has(t);

function patchSourceQuirks(text) {
  return text
    // Strip page header / title / page numbers.
    .replace(/英文銜接教材\s*英文單字\s*2000/g, ' ')
    .replace(/英文單字\s*2000/g, ' ')
    .replace(/^\s*\d{1,2}\s*$/gm, ' ')
    // "prop." typo for "pron."
    .replace(/\bprop\./g, 'pron.')
    // Missing period after lone POS letter directly followed by Chinese:
    //   "cross v 穿過" -> "cross v. 穿過"
    .replace(/\b(n|v|adj|adv|prep|conj|pron|aux)(\s+)(?=[一-鿿])/g, '$1.$2')
    // Optional suffix parens: backward(s) -> backward
    .replace(/\(s\)/g, '')
    // Single missing-POS case: "foggy 濃霧的" -> "foggy adj. 濃霧的"
    .replace(/\bfoggy\s+(?=濃霧的)/, 'foggy adj. ');
}

function parse(text) {
  const cleaned = patchSourceQuirks(text);
  const tokens = cleaned.split(/\s+/).filter(Boolean);

  const entries = [];
  let currentLetter = null;
  let pendingWords = [];
  let entry = null; // { wordTokens, pos, meaningTokens }

  function finalize() {
    if (!entry) return;
    const word = entry.wordTokens.join(' ').trim();
    const meaning = entry.meaningTokens.join('').trim();
    if (word && entry.pos && meaning) {
      // Normalize curly apostrophe to ASCII so dictionary lookups don't break.
      const normalized = word.replace(/[‘’]/g, "'");
      entries.push({
        word: normalized,
        partOfSpeech: entry.pos.replace('.', ''),
        meaningZh: meaning,
        letter: currentLetter ?? word[0].toUpperCase(),
      });
    }
    entry = null;
  }

  for (const tok of tokens) {
    if (isChapterMarker(tok)) {
      finalize();
      pendingWords = [];
      currentLetter = tok;
      continue;
    }

    if (isPosToken(tok)) {
      // A POS marker starts a new entry; the previously-collected English
      // tokens are the headword. Finalize whatever was open first.
      finalize();
      entry = { wordTokens: pendingWords, pos: tok, meaningTokens: [] };
      pendingWords = [];
      continue;
    }

    if (isEnglishWord(tok)) {
      // English word after a meaning => previous entry is done.
      if (entry) finalize();
      pendingWords.push(tok);
      continue;
    }

    // CJK / punctuation -> meaning of current entry.
    if (entry) entry.meaningTokens.push(tok);
  }
  finalize();

  // Per-letter ordering.
  const counters = new Map();
  for (const e of entries) {
    const n = (counters.get(e.letter) ?? 0) + 1;
    counters.set(e.letter, n);
    e.order = n;
  }
  return entries;
}

async function main() {
  const buffer = await readFile(PDF_PATH);
  const { text, numpages } = await pdfParse(buffer);
  console.log(`PDF: ${numpages} pages, ${text.length} chars`);

  const entries = parse(text);

  const byLetter = {};
  for (const e of entries) byLetter[e.letter] = (byLetter[e.letter] ?? 0) + 1;
  const byPos = {};
  for (const e of entries) byPos[e.partOfSpeech] = (byPos[e.partOfSpeech] ?? 0) + 1;

  console.log(`\nParsed entries: ${entries.length}`);
  console.log('By letter:', byLetter);
  console.log('By POS:', byPos);

  // Sanity checks.
  const dups = new Map();
  for (const e of entries) {
    const key = `${e.word}|${e.partOfSpeech}`;
    dups.set(key, (dups.get(key) ?? 0) + 1);
  }
  const repeated = [...dups.entries()].filter(([, c]) => c > 1);
  if (repeated.length) {
    console.log('\nDuplicate entries:', repeated);
  }

  console.log('\nSample (first 3):', JSON.stringify(entries.slice(0, 3), null, 2));
  console.log('Sample (last 2):', JSON.stringify(entries.slice(-2), null, 2));

  await writeFile(OUT_PATH, JSON.stringify(entries, null, 2), 'utf8');
  console.log(`\nWrote ${OUT_PATH.pathname}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

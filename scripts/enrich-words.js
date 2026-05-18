// Enrich the parsed word list with KK phonetic, example sentence (en/zh),
// emoji, and synonyms/antonyms using Gemini.
//
// Inputs:  data/words-raw.json
// Output:  data/words.json (or data/words-sample.json with --sample N)
// Resume:  data/.enrich-progress.json (raw partial results, batch-keyed)
//
// Usage:
//   GEMINI_API_KEY=... node scripts/enrich-words.js --sample 50
//   GEMINI_API_KEY=... node scripts/enrich-words.js
//   GEMINI_API_KEY=... node scripts/enrich-words.js --resume

import { readFile, writeFile, access } from 'node:fs/promises';
import { GoogleGenerativeAI } from '@google/generative-ai';

const RAW_PATH = new URL('../data/words-raw.json', import.meta.url);
const FULL_OUT = new URL('../data/words.json', import.meta.url);
const SAMPLE_OUT = new URL('../data/words-sample.json', import.meta.url);
const PROGRESS_PATH = new URL('../data/.enrich-progress.json', import.meta.url);

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const BATCH_SIZE = 15;        // words per API call
const CONCURRENCY = 4;         // parallel API calls
const MAX_RETRIES = 3;

const args = process.argv.slice(2);
const sampleIdx = args.indexOf('--sample');
const sampleSize = sampleIdx >= 0 ? Number(args[sampleIdx + 1]) : null;

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is required.');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({
  model: MODEL,
  generationConfig: {
    responseMimeType: 'application/json',
    temperature: 0.3,
  },
});

const PROMPT_TMPL = (items) => `You are a friendly English vocabulary helper for Taiwanese students aged 10-15.

For EACH word below, return enrichment data. The Chinese meaning is given as context.

Return a JSON array where each element has the same order and these fields:
- "word": the word (echo back)
- "phonetic": KK phonetic transcription with leading/trailing slashes, e.g. "/ˈeɪbəl/". If unsure, use "".
- "exampleEn": ONE simple example sentence using the word, max 10 words, vocabulary appropriate for a 12-year-old.
- "exampleZh": Traditional Chinese translation of the example sentence.
- "emoji": 1-2 emoji characters that visually represent the word, or null if the word is abstract (e.g., prepositions, "about", "almost").
- "synonyms": array of up to 2 single-word English synonyms (lowercase). Empty array if none clearly apply.
- "antonyms": array of up to 2 single-word English antonyms (lowercase). Empty array if none clearly apply.

Words:
${items.map((it, i) => `${i + 1}. ${it.word} (${it.partOfSpeech}.) — ${it.meaningZh}`).join('\n')}

Output ONLY the JSON array, no markdown, no commentary.`;

async function loadProgress() {
  try {
    await access(PROGRESS_PATH);
    const txt = await readFile(PROGRESS_PATH, 'utf8');
    return JSON.parse(txt);
  } catch {
    return {};
  }
}

async function saveProgress(progress) {
  await writeFile(PROGRESS_PATH, JSON.stringify(progress), 'utf8');
}

async function callGemini(batch, attempt = 1) {
  try {
    const result = await model.generateContent(PROMPT_TMPL(batch));
    const text = result.response.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.length !== batch.length) {
      throw new Error(`Expected ${batch.length} items, got ${parsed?.length}`);
    }
    return parsed;
  } catch (err) {
    if (attempt >= MAX_RETRIES) throw err;
    const wait = 1000 * Math.pow(2, attempt);
    console.warn(`  retry #${attempt} in ${wait}ms: ${err.message}`);
    await new Promise((r) => setTimeout(r, wait));
    return callGemini(batch, attempt + 1);
  }
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function processWithConcurrency(batches, progress) {
  let done = 0;
  const total = batches.length;
  const queue = batches.map((b, i) => ({ batch: b, key: `b${i}` }));

  async function worker(id) {
    while (queue.length) {
      const job = queue.shift();
      if (!job) return;
      if (progress[job.key]) {
        done++;
        continue;
      }
      const result = await callGemini(job.batch);
      progress[job.key] = result;
      done++;
      if (done % 5 === 0 || done === total) {
        await saveProgress(progress);
        console.log(`  [worker ${id}] ${done}/${total} batches done`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1))
  );
  await saveProgress(progress);
}

function mergeEnrichment(rawWords, batches, progress) {
  const enrichmentByWord = new Map();
  for (let i = 0; i < batches.length; i++) {
    const result = progress[`b${i}`];
    if (!result) continue;
    for (let j = 0; j < result.length; j++) {
      const sourceWord = batches[i][j].word;
      enrichmentByWord.set(sourceWord, result[j]);
    }
  }

  // Build a set of known headwords so we can filter synonyms/antonyms to ones
  // that exist in our vocabulary database.
  const knownWords = new Set(rawWords.map((w) => w.word.toLowerCase()));

  return rawWords.map((w) => {
    const e = enrichmentByWord.get(w.word) ?? {};
    const filterRefs = (arr) =>
      Array.isArray(arr)
        ? arr.filter((x) => typeof x === 'string' && knownWords.has(x.toLowerCase()))
        : [];
    return {
      ...w,
      phonetic: e.phonetic ?? '',
      exampleEn: e.exampleEn ?? '',
      exampleZh: e.exampleZh ?? '',
      emoji: e.emoji ?? null,
      synonyms: filterRefs(e.synonyms),
      antonyms: filterRefs(e.antonyms),
    };
  });
}

async function main() {
  const raw = JSON.parse(await readFile(RAW_PATH, 'utf8'));
  const words = sampleSize ? raw.slice(0, sampleSize) : raw;
  const outPath = sampleSize ? SAMPLE_OUT : FULL_OUT;

  console.log(`Enriching ${words.length} words (model: ${MODEL})`);
  console.log(`Batch size: ${BATCH_SIZE}, concurrency: ${CONCURRENCY}`);

  const batches = chunk(words, BATCH_SIZE);
  const progress = await loadProgress();

  const cachedCount = Object.keys(progress).filter((k) =>
    k.startsWith('b') && Number(k.slice(1)) < batches.length
  ).length;
  console.log(`Total batches: ${batches.length} (${cachedCount} already done from previous run)`);

  const t0 = Date.now();
  await processWithConcurrency(batches, progress);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\nAPI work done in ${secs}s. Merging…`);

  const enriched = mergeEnrichment(words, batches, progress);

  // Quick stats
  const withEmoji = enriched.filter((e) => e.emoji).length;
  const withPhonetic = enriched.filter((e) => e.phonetic).length;
  const withExample = enriched.filter((e) => e.exampleEn).length;
  console.log(`Enriched: ${enriched.length}`);
  console.log(`  with phonetic: ${withPhonetic}`);
  console.log(`  with example:  ${withExample}`);
  console.log(`  with emoji:    ${withEmoji}`);

  await writeFile(outPath, JSON.stringify(enriched, null, 2), 'utf8');
  console.log(`\nWrote ${outPath.pathname}`);

  // Show a couple of samples for review
  console.log('\n--- 3 sample entries ---');
  console.log(JSON.stringify(enriched.slice(0, 3), null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

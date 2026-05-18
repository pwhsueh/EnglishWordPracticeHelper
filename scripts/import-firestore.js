// Import data/words.json into Firestore using firebase-admin.
//
// Setup:
//   1. Create a Firebase project, enable Firestore.
//   2. Generate a service account key (Project settings > Service accounts >
//      Generate new private key) and save it as service-account.json in this
//      project root (NOT committed; in .gitignore).
//   3. Set GOOGLE_APPLICATION_CREDENTIALS or pass via env.
//
// Usage:
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/import-firestore.js
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/import-firestore.js --dry

import { readFile } from 'node:fs/promises';
import admin from 'firebase-admin';

const WORDS_PATH = new URL('../data/words.json', import.meta.url);
const COLLECTION = 'words';
const BATCH_SIZE = 400; // Firestore batch limit is 500

const dryRun = process.argv.includes('--dry');

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('GOOGLE_APPLICATION_CREDENTIALS env var must point to your service account JSON.');
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.applicationDefault() });
const db = admin.firestore();

function safeDocId(word) {
  // Firestore doc IDs cannot contain '/'. Replace any unsafe chars.
  return word.replace(/\//g, '-').replace(/\s+/g, '_');
}

async function main() {
  const words = JSON.parse(await readFile(WORDS_PATH, 'utf8'));
  console.log(`Loading ${words.length} words → collection "${COLLECTION}"`);
  if (dryRun) console.log('(dry run — no writes)');

  let written = 0;
  for (let i = 0; i < words.length; i += BATCH_SIZE) {
    const slice = words.slice(i, i + BATCH_SIZE);
    if (!dryRun) {
      const batch = db.batch();
      for (const w of slice) {
        const ref = db.collection(COLLECTION).doc(safeDocId(w.word));
        batch.set(ref, w);
      }
      await batch.commit();
    }
    written += slice.length;
    console.log(`  ${written}/${words.length}`);
  }

  console.log(dryRun ? 'Dry run complete.' : 'Import complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

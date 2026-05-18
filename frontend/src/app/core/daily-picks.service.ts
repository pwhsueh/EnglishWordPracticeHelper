import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from '@angular/fire/firestore';
import { AuthService } from './auth.service';
import { ProgressService } from './progress.service';
import { WordsService, sample, shuffle } from './words.service';
import { todayISO } from '../shared/user-profile.model';

const PICK_SIZE = 10;
/** Once we've collected this many candidate new words, stop scanning letters. */
const CANDIDATE_TARGET = 30;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface DailyPickDoc {
  wordIds: string[];
}

@Injectable({ providedIn: 'root' })
export class DailyPicksService {
  private db = inject(Firestore);
  private auth = inject(AuthService);
  private words = inject(WordsService);
  private progress = inject(ProgressService);

  /** Returns today's locked-in pick, generating + saving it on first call. */
  async getOrCreateToday(): Promise<string[]> {
    const today = todayISO();
    const existing = await this.fetch(today);
    if (existing && existing.length > 0) return existing;
    const ids = await this.generate();
    if (ids.length > 0) await this.save(today, ids);
    return ids;
  }

  /** Today's count without writing — used to render the practice-page card. */
  async getTodayCount(): Promise<number> {
    const today = todayISO();
    const existing = await this.fetch(today);
    return existing?.length ?? PICK_SIZE; // pretend full when not yet generated
  }

  private async fetch(date: string): Promise<string[] | null> {
    const uid = this.auth.user()?.uid;
    if (!uid) return null;
    const snap = await getDoc(doc(this.db, `users/${uid}/dailyPicks/${date}`));
    if (!snap.exists()) return null;
    return (snap.data() as DailyPickDoc).wordIds ?? null;
  }

  private async save(date: string, ids: string[]) {
    const uid = this.auth.user()?.uid;
    if (!uid) return;
    await setDoc(doc(this.db, `users/${uid}/dailyPicks/${date}`), {
      wordIds: ids,
      createdAt: serverTimestamp(),
    });
  }

  private async generate(): Promise<string[]> {
    const progress = await this.progress.fetchAllProgress();
    const attempted = new Set(progress.map((p) => p.wordId));

    // Walk letters in random order, accumulating words the user hasn't touched.
    const letters = shuffle(ALPHABET);
    const candidates: string[] = [];
    for (const letter of letters) {
      const pool = await this.words.fetchByLetter(letter);
      for (const w of pool) {
        if (!attempted.has(w.word)) candidates.push(w.word);
      }
      if (candidates.length >= CANDIDATE_TARGET) break;
    }

    // If user has somehow attempted everything, fall back to any random words.
    if (candidates.length === 0) {
      const pool = await this.words.fetchByLetter(letters[0]);
      candidates.push(...pool.map((w) => w.word));
    }
    return sample(candidates, Math.min(PICK_SIZE, candidates.length));
  }
}

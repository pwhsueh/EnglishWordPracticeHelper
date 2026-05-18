import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  docData,
  getDocs,
  query,
  where,
  orderBy,
} from '@angular/fire/firestore';
import { Observable, firstValueFrom } from 'rxjs';
import { take } from 'rxjs/operators';
import { Word } from '../shared/word.model';

@Injectable({ providedIn: 'root' })
export class WordsService {
  private db = inject(Firestore);
  private letterCache = new Map<string, Promise<Word[]>>();

  byLetter(letter: string): Observable<Word[]> {
    const q = query(
      collection(this.db, 'words'),
      where('letter', '==', letter.toUpperCase()),
      orderBy('order'),
    );
    return collectionData(q) as Observable<Word[]>;
  }

  byId(wordId: string): Observable<Word | undefined> {
    return docData(doc(this.db, 'words', wordId)) as Observable<Word | undefined>;
  }

  /** Eager fetch with per-letter caching — used by quiz / SRS flows. */
  fetchByLetter(letter: string): Promise<Word[]> {
    const key = letter.toUpperCase();
    let cached = this.letterCache.get(key);
    if (!cached) {
      const q = query(
        collection(this.db, 'words'),
        where('letter', '==', key),
        orderBy('order'),
      );
      cached = getDocs(q).then((snap) => snap.docs.map((d) => d.data() as Word));
      this.letterCache.set(key, cached);
    }
    return cached;
  }

  async fetchByIds(ids: string[]): Promise<Word[]> {
    const results = await Promise.all(
      ids.map((id) => firstValueFrom(this.byId(id).pipe(take(1)))),
    );
    return results.filter((w): w is Word => !!w);
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick `count` items uniformly at random without replacement. */
export function sample<T>(arr: T[], count: number): T[] {
  return shuffle(arr).slice(0, count);
}

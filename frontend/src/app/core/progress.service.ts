import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  doc,
  writeBatch,
  serverTimestamp,
  increment,
  collection,
  collectionData,
  getDocs,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { UserProfileService } from './user-profile.service';
import { WordProgress } from '../shared/progress.model';

export interface AnswerRecord {
  wordId: string;
  correct: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private db = inject(Firestore);
  private auth = inject(AuthService);
  private userProfile = inject(UserProfileService);

  /**
   * Persist the answers from a finished quiz session as a single batch and
   * update the user's profile counters / streak.
   */
  async recordSession(answers: AnswerRecord[]) {
    const uid = this.auth.user()?.uid;
    if (!uid || answers.length === 0) return;

    const batch = writeBatch(this.db);
    for (const a of answers) {
      const ref = doc(this.db, `users/${uid}/progress/${a.wordId}`);
      batch.set(
        ref,
        {
          wordId: a.wordId,
          lastReviewed: serverTimestamp(),
          correctCount: increment(a.correct ? 1 : 0),
          wrongCount: increment(a.correct ? 0 : 1),
        },
        { merge: true },
      );
    }
    await batch.commit();

    const totalCorrect = answers.filter((a) => a.correct).length;
    await this.userProfile.recordSessionMeta({
      totalAnswered: answers.length,
      totalCorrect,
    });
  }

  /** Live stream for dashboards. */
  myProgress(): Observable<WordProgress[]> {
    const uid = this.auth.user()?.uid;
    if (!uid) return new Observable((s) => s.next([]));
    return collectionData(
      collection(this.db, `users/${uid}/progress`),
    ) as Observable<WordProgress[]>;
  }

  /** One-shot fetch — used by the SRS quiz initialisation. */
  async fetchAllProgress(): Promise<WordProgress[]> {
    const uid = this.auth.user()?.uid;
    if (!uid) return [];
    const snap = await getDocs(collection(this.db, `users/${uid}/progress`));
    return snap.docs.map((d) => d.data() as WordProgress);
  }

  /**
   * Words the user has gotten wrong at least once, sorted by mistake-iness
   * (more wrongs first, then more recent).
   */
  async fetchMistakes(): Promise<WordProgress[]> {
    const all = await this.fetchAllProgress();
    return all
      .filter((p) => (p.wrongCount ?? 0) > 0)
      .sort((a, b) => {
        const byWrong = (b.wrongCount ?? 0) - (a.wrongCount ?? 0);
        if (byWrong !== 0) return byWrong;
        const aTs = a.lastReviewed?.toMillis?.() ?? 0;
        const bTs = b.lastReviewed?.toMillis?.() ?? 0;
        return bTs - aTs;
      });
  }
}

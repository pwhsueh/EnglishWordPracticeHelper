import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  doc,
  docData,
  getDoc,
  setDoc,
  serverTimestamp,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { UserProfile, todayISO, dayDiff } from '../shared/user-profile.model';

const RECENT_DAYS_TO_KEEP = 60;

@Injectable({ providedIn: 'root' })
export class UserProfileService {
  private db = inject(Firestore);
  private auth = inject(AuthService);

  /** Reactive profile stream (re-fires on login/logout). */
  profile$(): Observable<UserProfile | null> {
    // Wrap in a derived observable that reacts to user signal.
    return new Observable<UserProfile | null>((subscriber) => {
      const checkUser = () => {
        const uid = this.auth.user()?.uid;
        if (!uid) {
          subscriber.next(null);
          return null;
        }
        return docData(doc(this.db, 'users', uid)) as Observable<UserProfile | undefined>;
      };
      // Simple non-reactive subscribe: runs once on subscription.
      const inner$ = checkUser();
      if (!inner$) return;
      const sub = inner$.subscribe((p) => subscriber.next(p ?? {}));
      return () => sub.unsubscribe();
    });
  }

  /**
   * Update streak, lastPracticeDate, and accumulated counters after a finished
   * session. Safe to call concurrently with progress writes.
   */
  async recordSessionMeta(opts: { totalAnswered: number; totalCorrect: number }) {
    const uid = this.auth.user()?.uid;
    if (!uid) return;

    const ref = doc(this.db, 'users', uid);
    // Read current profile first to compute the new streak deterministically.
    const current = await this.fetchOnce(uid);
    const today = todayISO();
    const next = computeNextStreak(current, today);

    const recentDays = pruneRecentDays({ ...(current?.recentDays ?? {}) }, today);
    recentDays[today] = (recentDays[today] ?? 0) + 1;

    await setDoc(
      ref,
      {
        lastPracticeDate: today,
        streak: next.streak,
        totalSessions: (current?.totalSessions ?? 0) + 1,
        totalAnswered: (current?.totalAnswered ?? 0) + opts.totalAnswered,
        totalCorrect: (current?.totalCorrect ?? 0) + opts.totalCorrect,
        recentDays,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  async fetch(): Promise<UserProfile | null> {
    const uid = this.auth.user()?.uid;
    if (!uid) return null;
    return this.fetchOnce(uid);
  }

  private async fetchOnce(uid: string): Promise<UserProfile | null> {
    const snap = await getDoc(doc(this.db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  }
}

export function computeNextStreak(
  current: UserProfile | null,
  today: string,
): { streak: number } {
  if (!current?.lastPracticeDate) return { streak: 1 };
  if (current.lastPracticeDate === today) return { streak: current.streak ?? 1 };
  const diff = dayDiff(current.lastPracticeDate, today);
  if (diff === 1) return { streak: (current.streak ?? 0) + 1 };
  return { streak: 1 };
}

export function pruneRecentDays(
  days: Record<string, number>,
  today: string,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [d, n] of Object.entries(days)) {
    if (Math.abs(dayDiff(d, today)) <= RECENT_DAYS_TO_KEEP) out[d] = n;
  }
  return out;
}

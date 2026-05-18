import { WordProgress } from './progress.model';
import { dayDiff, todayISO } from './user-profile.model';

export type Mastery = 'new' | 'learning' | 'mastered';

export function masteryOf(p: WordProgress | undefined | null): Mastery {
  if (!p) return 'new';
  const total = (p.correctCount ?? 0) + (p.wrongCount ?? 0);
  if (total === 0) return 'new';
  const accuracy = (p.correctCount ?? 0) / total;
  if (total >= 3 && accuracy >= 0.8) return 'mastered';
  return 'learning';
}

export interface MasteryStats {
  mastered: number;
  learning: number;
  attempted: number;   // mastered + learning
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number; // 0..100
}

export function computeMasteryStats(progress: WordProgress[]): MasteryStats {
  let mastered = 0;
  let learning = 0;
  let totalAnswered = 0;
  let totalCorrect = 0;

  for (const p of progress) {
    const c = p.correctCount ?? 0;
    const w = p.wrongCount ?? 0;
    totalCorrect += c;
    totalAnswered += c + w;
    const m = masteryOf(p);
    if (m === 'mastered') mastered++;
    else if (m === 'learning') learning++;
  }

  return {
    mastered,
    learning,
    attempted: mastered + learning,
    totalAnswered,
    totalCorrect,
    accuracyPct: totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
  };
}

/**
 * Score a word's review urgency. Higher = more urgent.
 *
 * Heuristic: each word has an ideal interval that grows with accuracy
 * (well-learnt words don't need to be reviewed every day). The further past
 * that interval we are, the more urgent.
 */
export function urgency(p: WordProgress, nowMs = Date.now()): number {
  const lastMs = p.lastReviewed?.toMillis?.() ?? 0;
  const daysSince = (nowMs - lastMs) / 86400000;

  const c = p.correctCount ?? 0;
  const w = p.wrongCount ?? 0;
  const total = c + w;
  const accuracy = total > 0 ? c / total : 0;

  // Interval in days: 1 day for low accuracy, up to 7 days for perfect ones.
  const interval = Math.max(1, accuracy * 7);

  // Wrong-skewed words always feel more urgent.
  const wrongBoost = w > c ? 1.5 : 1;

  return (daysSince / interval) * wrongBoost;
}

/** Pick the N most urgent words to review. Excludes never-touched words. */
export function pickReviewQueue(progress: WordProgress[], count: number): WordProgress[] {
  return progress
    .filter((p) => (p.correctCount ?? 0) + (p.wrongCount ?? 0) > 0)
    .map((p) => ({ p, score: urgency(p) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ p }) => p);
}

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string;
  /** Mon..Sun label in zh-TW */
  label: string;
  /** Number of sessions logged that day. */
  sessions: number;
  isToday: boolean;
}

const DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export function weekCalendar(
  recentDays: Record<string, number> | undefined,
  today = todayISO(),
): CalendarDay[] {
  const todayD = new Date(today);
  const out: CalendarDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayD);
    d.setDate(todayD.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({
      date: iso,
      label: DAY_LABELS[d.getDay()],
      sessions: recentDays?.[iso] ?? 0,
      isToday: iso === today,
    });
  }
  return out;
}

export interface Badge {
  id: string;
  emoji: string;
  title: string;
  hint: string;
  unlocked: boolean;
}

export function computeBadges(opts: {
  streak: number;
  totalAnswered: number;
  mastered: number;
}): Badge[] {
  return [
    {
      id: 'streak-3',
      emoji: '🔥',
      title: '3 天連勝',
      hint: '連續練習 3 天',
      unlocked: opts.streak >= 3,
    },
    {
      id: 'streak-7',
      emoji: '💎',
      title: '一週達人',
      hint: '連續練習 7 天',
      unlocked: opts.streak >= 7,
    },
    {
      id: 'mastered-50',
      emoji: '🎓',
      title: '熟練 50 字',
      hint: '熟練 50 個單字',
      unlocked: opts.mastered >= 50,
    },
    {
      id: 'answered-100',
      emoji: '🏆',
      title: '百題達人',
      hint: '累計答題 100 次',
      unlocked: opts.totalAnswered >= 100,
    },
  ];
}

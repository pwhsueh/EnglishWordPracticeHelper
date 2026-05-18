export interface UserProfile {
  /** YYYY-MM-DD of the most recent practice session. */
  lastPracticeDate?: string;
  streak?: number;
  totalSessions?: number;
  totalAnswered?: number;
  totalCorrect?: number;
  /** Map of YYYY-MM-DD -> session count, last 60 days. */
  recentDays?: Record<string, number>;
}

export const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const dayDiff = (a: string, b: string): number => {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
};

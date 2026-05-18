import { Injectable, signal } from '@angular/core';
import { Word } from '../shared/word.model';

export type QuizMode = 'en-zh' | 'zh-en' | 'listen' | 'spell';

export interface QuizMistake {
  word: Word;
  pickedAnswer: string;
}

export interface SessionResult {
  mode: QuizMode;
  letter: string;
  total: number;
  correct: number;
  mistakes: QuizMistake[];
}

@Injectable({ providedIn: 'root' })
export class PracticeSessionService {
  /** Last completed session — read by ResultComponent after quiz finishes. */
  readonly lastResult = signal<SessionResult | null>(null);
}

export const QUIZ_MODE_LABELS: Record<QuizMode, { title: string; hint: string; emoji: string }> = {
  'en-zh': { title: '看英選中', hint: '看英文單字，選出中文意思', emoji: '🔤' },
  'zh-en': { title: '看中選英', hint: '看中文意思，選出英文單字', emoji: '🈯' },
  listen: { title: '聽音辨字', hint: '聽英文發音，選出英文單字', emoji: '🎧' },
  spell: { title: '拼字練習', hint: '看中文意思，用鍵盤打出英文', emoji: '⌨️' },
};

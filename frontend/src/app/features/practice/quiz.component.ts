import {
  Component,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Word } from '../../shared/word.model';
import { WordsService, sample, shuffle } from '../../core/words.service';
import { ProgressService } from '../../core/progress.service';
import { DailyPicksService } from '../../core/daily-picks.service';
import {
  PracticeSessionService,
  QUIZ_MODE_LABELS,
  QuizMistake,
  QuizMode,
} from '../../core/practice-session.service';
import { pickReviewQueue } from '../../shared/stats';

interface Question {
  word: Word;
  /** Multiple-choice options (empty for spell mode). */
  options: string[];
  correctAnswer: string;
}

const QUESTIONS_PER_SESSION = 10;
const OPTIONS_PER_QUESTION = 4;
const REVIEW_SENTINEL = 'review';
const DAILY_SENTINEL = 'daily';
const MISTAKES_SENTINEL = 'mistakes';
const SPECIAL_LETTERS = new Set([REVIEW_SENTINEL, DAILY_SENTINEL, MISTAKES_SENTINEL]);

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './quiz.component.html',
  styleUrl: './quiz.component.scss',
})
export class QuizComponent implements OnInit {
  @Input() mode: QuizMode = 'en-zh';
  @Input() letter = '';

  private words = inject(WordsService);
  private progress = inject(ProgressService);
  private dailyPicks = inject(DailyPicksService);
  private session = inject(PracticeSessionService);
  private router = inject(Router);

  modeMeta = QUIZ_MODE_LABELS;

  loading = signal(true);
  error = signal<string | null>(null);
  questions = signal<Question[]>([]);
  index = signal(0);
  picked = signal<string | null>(null);
  spellInput = signal('');
  mistakes: QuizMistake[] = [];
  correctCount = 0;

  @ViewChild('spellInputEl') spellInputEl?: ElementRef<HTMLInputElement>;

  current = computed(() => this.questions()[this.index()] ?? null);
  progressPct = computed(() =>
    this.questions().length ? ((this.index() + 1) / this.questions().length) * 100 : 0,
  );
  isAnswered = computed(() => this.picked() !== null);
  isReviewMode = computed(() => this.letter === REVIEW_SENTINEL);
  isDailyMode = computed(() => this.letter === DAILY_SENTINEL);
  isMistakesMode = computed(() => this.letter === MISTAKES_SENTINEL);
  isSpecial = computed(() => SPECIAL_LETTERS.has(this.letter));

  constructor() {
    // Auto-focus spell input when index advances.
    effect(() => {
      this.index();
      if (this.mode === 'spell') {
        queueMicrotask(() => this.spellInputEl?.nativeElement.focus());
      }
    });
  }

  async ngOnInit() {
    try {
      let built: Question[] | 'too-few';
      if (this.letter === REVIEW_SENTINEL) {
        built = await this.buildReviewQuestions();
      } else if (this.letter === DAILY_SENTINEL) {
        built = await this.buildDailyQuestions();
      } else if (this.letter === MISTAKES_SENTINEL) {
        built = await this.buildMistakesQuestions();
      } else {
        built = await this.buildLetterQuestions(this.letter);
      }

      if (built === 'too-few') {
        if (this.isReviewMode()) {
          this.error.set('還沒有複習對象，先去做幾題練習吧 📚');
        } else if (this.isDailyMode()) {
          this.error.set('今日新字載入失敗，請稍後再試 😅');
        } else if (this.isMistakesMode()) {
          this.error.set('還沒有錯題！繼續加油 🎉');
        } else {
          this.error.set('這個字母的單字太少，沒辦法練習 😅');
        }
        this.loading.set(false);
        return;
      }

      this.questions.set(built);
      this.loading.set(false);
      if (this.mode === 'listen') this.speakCurrent();
    } catch (err) {
      console.error(err);
      this.error.set('載入失敗，請稍後再試');
      this.loading.set(false);
    }
  }

  private async buildLetterQuestions(letter: string): Promise<Question[] | 'too-few'> {
    const pool = await this.words.fetchByLetter(letter);
    if (pool.length < OPTIONS_PER_QUESTION) return 'too-few';
    const chosen = sample(pool, Math.min(QUESTIONS_PER_SESSION, pool.length));
    return chosen.map((w) => this.makeQuestion(w, pool));
  }

  private async buildReviewQuestions(): Promise<Question[] | 'too-few'> {
    const allProgress = await this.progress.fetchAllProgress();
    const queue = pickReviewQueue(allProgress, QUESTIONS_PER_SESSION);
    if (queue.length === 0) return 'too-few';

    const reviewWords = await this.words.fetchByIds(queue.map((p) => p.wordId));
    if (reviewWords.length === 0) return 'too-few';
    return this.buildQuestionsForWords(reviewWords);
  }

  private async buildDailyQuestions(): Promise<Question[] | 'too-few'> {
    const ids = await this.dailyPicks.getOrCreateToday();
    if (ids.length === 0) return 'too-few';
    const dailyWords = await this.words.fetchByIds(ids);
    if (dailyWords.length === 0) return 'too-few';
    return this.buildQuestionsForWords(dailyWords);
  }

  private async buildMistakesQuestions(): Promise<Question[] | 'too-few'> {
    const mistakes = await this.progress.fetchMistakes();
    if (mistakes.length === 0) return 'too-few';
    // Take the top N mistakes (most-wrong + most-recent first).
    const ids = mistakes.slice(0, QUESTIONS_PER_SESSION).map((m) => m.wordId);
    const mistakeWords = await this.words.fetchByIds(ids);
    if (mistakeWords.length === 0) return 'too-few';
    return this.buildQuestionsForWords(mistakeWords);
  }

  /** Pre-fetches every letter pool needed so distractors stay relevant. */
  private async buildQuestionsForWords(words: Word[]): Promise<Question[]> {
    const letters = new Set(words.map((w) => w.letter));
    const poolByLetter = new Map<string, Word[]>();
    await Promise.all(
      [...letters].map(async (l) => {
        poolByLetter.set(l, await this.words.fetchByLetter(l));
      }),
    );
    return words.map((w) =>
      this.makeQuestion(w, poolByLetter.get(w.letter) ?? words),
    );
  }

  private makeQuestion(word: Word, distractorPool: Word[]): Question {
    const correctAnswer = this.answerFor(word);
    if (this.mode === 'spell') {
      return { word, options: [], correctAnswer };
    }
    const others = distractorPool.filter((w) => w.word !== word.word);
    const distractors = sample(others, Math.max(0, OPTIONS_PER_QUESTION - 1));
    const options = shuffle([
      correctAnswer,
      ...distractors.map((w) => this.answerFor(w)),
    ]);
    return { word, options, correctAnswer };
  }

  private answerFor(w: Word): string {
    return this.mode === 'en-zh' ? w.meaningZh : w.word;
  }

  pick(option: string) {
    if (this.isAnswered()) return;
    this.picked.set(option);
    const q = this.current();
    if (!q) return;
    if (option === q.correctAnswer) this.correctCount++;
    else this.mistakes.push({ word: q.word, pickedAnswer: option });
  }

  submitSpell() {
    if (this.isAnswered()) return;
    const guess = this.spellInput().trim().toLowerCase();
    if (!guess) return;
    const q = this.current();
    if (!q) return;
    const correct = q.correctAnswer.trim().toLowerCase();
    this.picked.set(guess);
    if (guess === correct) this.correctCount++;
    else this.mistakes.push({ word: q.word, pickedAnswer: guess });
  }

  isCorrectOption(opt: string) {
    return this.isAnswered() && opt === this.current()?.correctAnswer;
  }

  isWrongPick(opt: string) {
    return this.isAnswered() && opt === this.picked() && opt !== this.current()?.correctAnswer;
  }

  spellWasCorrect() {
    return (
      this.isAnswered() &&
      this.picked()?.toLowerCase() === this.current()?.correctAnswer.toLowerCase()
    );
  }

  speakCurrent() {
    const w = this.current();
    if (w) this.speak(w.word.word);
  }

  speak(text: string) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  next() {
    const total = this.questions().length;
    if (this.index() < total - 1) {
      this.index.update((i) => i + 1);
      this.picked.set(null);
      this.spellInput.set('');
      if (this.mode === 'listen') this.speakCurrent();
      return;
    }
    this.finishSession();
  }

  private finishSession() {
    const total = this.questions().length;
    const answers = this.questions().map((q) => ({
      wordId: q.word.word,
      correct: !this.mistakes.find((m) => m.word.word === q.word.word),
    }));

    this.session.lastResult.set({
      mode: this.mode,
      letter: this.letter,
      total,
      correct: this.correctCount,
      mistakes: this.mistakes,
    });

    void this.progress.recordSession(answers);
    this.router.navigate(['/practice', this.mode, this.letter, 'result']);
  }
}

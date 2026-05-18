import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../../core/progress.service';
import { WordsService } from '../../core/words.service';
import { Word, POS_LABEL_ZH } from '../../shared/word.model';
import { WordProgress } from '../../shared/progress.model';

interface MistakeRow {
  word: Word;
  correctCount: number;
  wrongCount: number;
}

@Component({
  selector: 'app-mistakes',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './mistakes.component.html',
  styleUrl: './mistakes.component.scss',
})
export class MistakesComponent implements OnInit {
  private progress = inject(ProgressService);
  private words = inject(WordsService);

  loading = signal(true);
  rows = signal<MistakeRow[]>([]);
  posLabel = POS_LABEL_ZH;

  total = computed(() => this.rows().length);

  async ngOnInit() {
    try {
      const mistakes = await this.progress.fetchMistakes();
      if (mistakes.length === 0) {
        this.rows.set([]);
        this.loading.set(false);
        return;
      }

      // Fetch the actual word data; preserve the mistake ordering.
      const words = await this.words.fetchByIds(mistakes.map((m) => m.wordId));
      const byId = new Map(words.map((w) => [w.word, w]));

      const merged: MistakeRow[] = [];
      for (const m of mistakes) {
        const w = byId.get(m.wordId);
        if (w) {
          merged.push({
            word: w,
            correctCount: m.correctCount ?? 0,
            wrongCount: m.wrongCount ?? 0,
          });
        }
      }
      this.rows.set(merged);
    } catch (err) {
      console.error('mistakes load failed', err);
    } finally {
      this.loading.set(false);
    }
  }

  speak(word: string) {
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  accuracy(r: MistakeRow): number {
    const total = r.correctCount + r.wrongCount;
    return total ? Math.round((r.correctCount / total) * 100) : 0;
  }
}

import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QUIZ_MODE_LABELS, QuizMode } from '../../core/practice-session.service';
import { ProgressService } from '../../core/progress.service';
import { DailyPicksService } from '../../core/daily-picks.service';
import { pickReviewQueue } from '../../shared/stats';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

@Component({
  selector: 'app-practice-letter',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './practice-letter.component.html',
  styleUrl: './practice-letter.component.scss',
})
export class PracticeLetterComponent implements OnInit {
  @Input() mode: QuizMode = 'en-zh';
  letters = ALPHABET;
  modeMeta = QUIZ_MODE_LABELS;

  private progress = inject(ProgressService);
  private dailyPicks = inject(DailyPicksService);

  dailyCount = signal<number | null>(null);
  reviewCount = signal<number | null>(null);
  mistakesCount = signal<number | null>(null);

  async ngOnInit() {
    const [progressResult, dailyCountResult] = await Promise.allSettled([
      this.progress.fetchAllProgress(),
      this.dailyPicks.getTodayCount(),
    ]);
    if (progressResult.status === 'fulfilled') {
      const all = progressResult.value;
      this.reviewCount.set(pickReviewQueue(all, 10).length);
      this.mistakesCount.set(all.filter((p) => (p.wrongCount ?? 0) > 0).length);
    } else {
      this.reviewCount.set(0);
      this.mistakesCount.set(0);
    }
    this.dailyCount.set(
      dailyCountResult.status === 'fulfilled' ? dailyCountResult.value : 10,
    );
  }
}

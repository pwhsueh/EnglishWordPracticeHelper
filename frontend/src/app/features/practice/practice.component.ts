import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  QUIZ_MODE_LABELS,
  QuizMode,
} from '../../core/practice-session.service';
import { ProgressService } from '../../core/progress.service';
import { DailyPicksService } from '../../core/daily-picks.service';
import { pickReviewQueue } from '../../shared/stats';

@Component({
  selector: 'app-practice',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './practice.component.html',
  styleUrl: './practice.component.scss',
})
export class PracticeComponent implements OnInit {
  private progress = inject(ProgressService);
  private dailyPicks = inject(DailyPicksService);

  reviewCount = signal<number | null>(null);
  dailyCount = signal<number | null>(null);
  mistakesCount = signal<number | null>(null);

  modes: { id: QuizMode; title: string; hint: string; emoji: string }[] = (
    Object.keys(QUIZ_MODE_LABELS) as QuizMode[]
  ).map((id) => ({ id, ...QUIZ_MODE_LABELS[id] }));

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

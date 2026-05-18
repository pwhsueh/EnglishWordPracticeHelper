import { Component, Input, computed, inject, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  PracticeSessionService,
  QUIZ_MODE_LABELS,
  QuizMode,
} from '../../core/practice-session.service';

@Component({
  selector: 'app-result',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './result.component.html',
  styleUrl: './result.component.scss',
})
export class ResultComponent implements OnInit {
  @Input() mode: QuizMode = 'en-zh';
  @Input() letter = '';

  private session = inject(PracticeSessionService);
  private router = inject(Router);

  result = this.session.lastResult;
  modeMeta = QUIZ_MODE_LABELS;

  scorePct = computed(() => {
    const r = this.result();
    return r ? Math.round((r.correct / r.total) * 100) : 0;
  });

  emoji = computed(() => {
    const p = this.scorePct();
    if (p === 100) return '🏆';
    if (p >= 80) return '🌟';
    if (p >= 60) return '😊';
    if (p >= 40) return '💪';
    return '📚';
  });

  message = computed(() => {
    const p = this.scorePct();
    if (p === 100) return '完美！全部都答對了！';
    if (p >= 80) return '太厲害了！再來一場！';
    if (p >= 60) return '不錯喔，繼續加油！';
    if (p >= 40) return '繼續努力，你可以的！';
    return '別灰心，多練習就會了！';
  });

  ngOnInit() {
    // If user landed here directly (no session), bounce back.
    if (!this.result()) {
      this.router.navigate(['/practice', this.mode]);
    }
  }
}

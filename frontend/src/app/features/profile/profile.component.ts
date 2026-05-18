import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ProgressService } from '../../core/progress.service';
import { UserProfileService } from '../../core/user-profile.service';
import { WordProgress } from '../../shared/progress.model';
import { UserProfile } from '../../shared/user-profile.model';
import {
  Badge,
  computeBadges,
  computeMasteryStats,
  weekCalendar,
} from '../../shared/stats';

@Component({
  selector: 'app-profile',
  standalone: true,
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  auth = inject(AuthService);
  private progress = inject(ProgressService);
  private userProfile = inject(UserProfileService);
  private router = inject(Router);

  loading = signal(true);
  profile = signal<UserProfile | null>(null);
  progressList = signal<WordProgress[]>([]);

  stats = computed(() => computeMasteryStats(this.progressList()));
  calendar = computed(() => weekCalendar(this.profile()?.recentDays));
  badges = computed<Badge[]>(() =>
    computeBadges({
      streak: this.profile()?.streak ?? 0,
      totalAnswered: this.stats().totalAnswered,
      mastered: this.stats().mastered,
    }),
  );

  async ngOnInit() {
    try {
      const [progress, prof] = await Promise.all([
        this.progress.fetchAllProgress(),
        this.userProfile.fetch(),
      ]);
      this.progressList.set(progress);
      this.profile.set(prof);
    } catch (err) {
      console.error('profile load failed', err);
    } finally {
      this.loading.set(false);
    }
  }

  async logout() {
    await this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}

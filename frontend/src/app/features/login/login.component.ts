import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  busy = signal(false);
  error = signal<string | null>(null);

  async google() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.loginWithGoogle();
      this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set('Google 登入失敗，請再試一次');
      console.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  async guest() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.loginAnonymously();
      this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set('登入失敗，請再試一次');
      console.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}

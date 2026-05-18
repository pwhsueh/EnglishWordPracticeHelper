import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  auth = inject(AuthService);

  greeting() {
    const u = this.auth.user();
    if (!u) return '哈囉！';
    if (u.isAnonymous) return '訪客你好！';
    return `${u.displayName?.split(' ')[0] ?? '你'} 你好！`;
  }
}

import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'learn',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/learn/learn.component').then((m) => m.LearnComponent),
      },
      {
        path: 'learn/:letter',
        loadComponent: () =>
          import('./features/learn/learn-letter.component').then(
            (m) => m.LearnLetterComponent
          ),
      },
      {
        path: 'practice',
        loadComponent: () =>
          import('./features/practice/practice.component').then(
            (m) => m.PracticeComponent
          ),
      },
      {
        path: 'practice/:mode',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/practice/practice-letter.component').then(
            (m) => m.PracticeLetterComponent
          ),
      },
      {
        path: 'practice/:mode/:letter',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/practice/quiz.component').then(
            (m) => m.QuizComponent
          ),
      },
      {
        path: 'practice/:mode/:letter/result',
        loadComponent: () =>
          import('./features/practice/result.component').then(
            (m) => m.ResultComponent
          ),
      },
      {
        path: 'mistakes',
        loadComponent: () =>
          import('./features/mistakes/mistakes.component').then(
            (m) => m.MistakesComponent
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile.component').then(
            (m) => m.ProfileComponent
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

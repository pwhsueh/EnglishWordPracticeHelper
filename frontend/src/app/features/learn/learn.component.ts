import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

@Component({
  selector: 'app-learn',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './learn.component.html',
  styleUrl: './learn.component.scss',
})
export class LearnComponent {
  letters = ALPHABET;
}

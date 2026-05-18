import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { Word, POS_LABEL_ZH } from '../../shared/word.model';
import { WordsService } from '../../core/words.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-learn-letter',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './learn-letter.component.html',
  styleUrl: './learn-letter.component.scss',
})
export class LearnLetterComponent implements OnInit {
  // Wired via withComponentInputBinding() — receives :letter from route.
  @Input() letter = '';

  private words = inject(WordsService);

  list = signal<Word[]>([]);
  loading = signal(true);
  posLabel = POS_LABEL_ZH;

  ngOnInit() {
    this.words.byLetter(this.letter).subscribe((items) => {
      this.list.set(items);
      this.loading.set(false);
    });
  }

  speak(word: string) {
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}

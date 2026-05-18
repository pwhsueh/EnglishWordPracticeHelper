import { Timestamp } from '@angular/fire/firestore';

export interface WordProgress {
  wordId: string;
  correctCount?: number;
  wrongCount?: number;
  lastReviewed?: Timestamp;
}

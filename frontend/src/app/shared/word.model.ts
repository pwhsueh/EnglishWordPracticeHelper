export type PartOfSpeech =
  | 'n'
  | 'v'
  | 'adj'
  | 'adv'
  | 'prep'
  | 'conj'
  | 'pron'
  | 'aux';

export interface Word {
  word: string;
  partOfSpeech: PartOfSpeech;
  meaningZh: string;
  letter: string;
  order: number;
  phonetic: string;
  exampleEn: string;
  exampleZh: string;
  emoji: string | null;
  synonyms: string[];
  antonyms: string[];
}

export const POS_LABEL_ZH: Record<PartOfSpeech, string> = {
  n: '名詞',
  v: '動詞',
  adj: '形容詞',
  adv: '副詞',
  prep: '介系詞',
  conj: '連接詞',
  pron: '代名詞',
  aux: '助動詞',
};

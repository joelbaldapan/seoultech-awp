export interface Token {
  /** The word as it appears on the sign. */
  surface: string;
  /** Dictionary forms to try, most likely first. */
  candidates: string[];
}

export interface Tokenizer {
  tokenize(text: string): Token[];
}

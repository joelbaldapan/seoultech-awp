import type { Token, Tokenizer } from './Tokenizer.ts';

/** Particles that attach to the end of nouns, longest first so 에서 wins over 에. */
const PARTICLES = [
  '에서는', '으로는', '에게서', '까지는', '부터는',
  '에서', '으로', '에게', '한테', '까지', '부터', '처럼', '보다', '마다', '이나', '이랑',
  '은', '는', '이', '가', '을', '를', '의', '에', '로', '와', '과', '도', '만', '나', '랑',
];

/** Polite endings common on signs. Stripping one and adding 다 gives the dictionary form of the verb. */
const VERB_ENDINGS = ['하십시오', '하세요', '해주세요', '해 주세요', '십시오', '주세요', '세요', '습니다', '합니다', '입니다', '하지 마세요', '지 마세요', '마세요'];

const HANGUL_RUN = /[가-힣]+/g;
const MAX_TOKENS = 12;

/**
 * A small rule-based tokenizer: finds runs of Hangul and proposes dictionary forms by
 * stripping particles and polite verb endings. It is deliberately simple and replaceable;
 * a morphological analyser can implement the same Tokenizer interface.
 */
export class RuleBasedKoreanTokenizer implements Tokenizer {
  tokenize(text: string): Token[] {
    const seen = new Set<string>();
    const tokens: Token[] = [];

    for (const [surface] of text.matchAll(HANGUL_RUN)) {
      if (seen.has(surface)) continue;
      seen.add(surface);
      tokens.push({ surface, candidates: this.candidatesFor(surface) });
      if (tokens.length === MAX_TOKENS) break;
    }
    return tokens;
  }

  private candidatesFor(surface: string): string[] {
    const candidates = [surface];

    for (const ending of VERB_ENDINGS) {
      const stem = surface.slice(0, -ending.length);
      if (surface.endsWith(ending) && stem.length > 0) {
        candidates.push(`${stem}다`);
        if (ending.startsWith('하') || ending.startsWith('해')) candidates.push(`${stem}하다`, stem);
        break;
      }
    }

    for (const particle of PARTICLES) {
      const stem = surface.slice(0, -particle.length);
      if (surface.endsWith(particle) && stem.length > 0) {
        candidates.push(stem);
        break;
      }
    }

    return [...new Set(candidates)];
  }
}

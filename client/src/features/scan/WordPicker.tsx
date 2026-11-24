import { Plus } from 'lucide-react';

export interface WordDraft {
  key: string;
  surface: string;
  term: string;
  meaning: string;
  keep: boolean;
  suggestions: string[];
  sourceId: string | null;
}

interface WordPickerProps {
  words: WordDraft[];
  errors: Record<string, string>;
  onChange(words: WordDraft[]): void;
}

let nextKey = 0;
export const newDraftKey = () => `word-${nextKey++}`;

export function WordPicker({ words, errors, onChange }: WordPickerProps) {
  const update = (key: string, patch: Partial<WordDraft>) =>
    onChange(words.map((word) => (word.key === key ? { ...word, ...patch } : word)));

  const addBlank = () =>
    onChange([...words, { key: newDraftKey(), surface: '', term: '', meaning: '', keep: true, suggestions: [], sourceId: null }]);

  return (
    <div className="word-picker">
      <ul className="word-picker__list">
        {words.map((word) => {
          const termId = `${word.key}-term`;
          const meaningId = `${word.key}-meaning`;
          return (
            <li key={word.key} className={word.keep ? 'word-row' : 'word-row word-row--skipped'}>
              <input
                type="checkbox"
                checked={word.keep}
                onChange={(event) => update(word.key, { keep: event.target.checked })}
                aria-label={`Keep ${word.term || 'this word'}`}
              />
              <div className="word-row__fields">
                <label className="visually-hidden" htmlFor={termId}>
                  Korean word
                </label>
                <input
                  id={termId}
                  className="input input--hangul"
                  lang="ko"
                  value={word.term}
                  placeholder="단어"
                  disabled={!word.keep}
                  onChange={(event) => update(word.key, { term: event.target.value })}
                />
                <label className="visually-hidden" htmlFor={meaningId}>
                  Meaning in English
                </label>
                <input
                  id={meaningId}
                  className="input"
                  value={word.meaning}
                  placeholder="Meaning"
                  disabled={!word.keep}
                  aria-invalid={errors[word.key] ? true : undefined}
                  onChange={(event) => update(word.key, { meaning: event.target.value })}
                />
              </div>
              {word.surface && word.surface !== word.term && (
                <p className="word-row__note">
                  On the sign as <span lang="ko">{word.surface}</span>
                </p>
              )}
              {word.suggestions.length > 1 && word.keep && (
                <p className="word-row__note">Also means: {word.suggestions.slice(1).join(', ')}</p>
              )}
              {errors[word.key] && <p className="field__error word-row__error">{errors[word.key]}</p>}
            </li>
          );
        })}
      </ul>
      <button type="button" className="button button--quiet" onClick={addBlank}>
        <Plus size={16} aria-hidden="true" />
        Add a word the scanner missed
      </button>
    </div>
  );
}

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KrdictProvider } from '../server/modules/dictionary/providers/krdictProvider.ts';
import { DictionaryUnavailableError } from '../server/modules/dictionary/providers/DictionaryProvider.ts';
import { FallbackDictionaryProvider } from '../server/modules/dictionary/providers/fallbackProvider.ts';
import { WiktionaryProvider } from '../server/modules/dictionary/providers/wiktionaryProvider.ts';
import { RuleBasedKoreanTokenizer } from '../server/modules/dictionary/tokenizer/ruleBasedKoreanTokenizer.ts';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<channel>
  <total>1</total>
  <item>
    <target_code>12345</target_code>
    <word>출구</word>
    <pos>명사</pos>
    <sense>
      <sense_order>1</sense_order>
      <definition>밖으로 나갈 수 있는 문이나 통로.</definition>
      <translation><trans_lang>영어</trans_lang><trans_word>exit; way out</trans_word><trans_dfn>A door or passage.</trans_dfn></translation>
    </sense>
  </item>
</channel>`;

test('KRDict XML becomes dictionary entries with English meanings', () => {
  const [entry] = new KrdictProvider('key').parse(SAMPLE);
  assert.deepEqual(entry, {
    headword: '출구',
    partOfSpeech: '명사',
    meanings: ['exit', 'way out'],
    definitionKo: '밖으로 나갈 수 있는 문이나 통로.',
    sourceId: '12345',
  });
});

test('a KRDict error response is reported as the dictionary being unavailable', () => {
  const xml = '<error><error_code>020</error_code><message>Unregistered key</message></error>';
  assert.throws(() => new KrdictProvider('key').parse(xml), DictionaryUnavailableError);
});

test('the tokenizer strips particles and polite endings to find dictionary forms', () => {
  const tokens = new RuleBasedKoreanTokenizer().tokenize('화장실은 2층에 있습니다. 문을 당기세요');
  const candidates = Object.fromEntries(tokens.map((token) => [token.surface, token.candidates]));
  assert.ok(candidates['화장실은']?.includes('화장실'));
  assert.ok(candidates['층에']?.includes('층'));
  assert.ok(candidates['있습니다']?.includes('있다'));
  assert.ok(candidates['당기세요']?.includes('당기다'));
});

test('Wiktionary HTML definitions become plain English meanings', () => {
  const data = {
    ko: [
      {
        partOfSpeech: 'Noun',
        definitions: [
          { definition: '<a rel="mw:WikiLink" href="/wiki/bathroom">bathroom</a>; <a href="/wiki/restroom">restroom</a>' },
          { definition: 'Alternative form of something' },
        ],
      },
    ],
    en: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'not Korean' }] }],
  };
  const [entry, ...rest] = new WiktionaryProvider().parse('화장실', data);
  assert.equal(rest.length, 0, 'only the Korean section is used');
  assert.deepEqual(entry?.meanings, ['bathroom', 'restroom']);
  assert.equal(entry?.partOfSpeech, 'Noun');
});

test('the fallback dictionary skips a provider that is down and one with no answer', async () => {
  const entry = { headword: '출구', partOfSpeech: null, meanings: ['exit'], definitionKo: null, sourceId: null };
  const down = { id: 'down', label: 'Down', lookup: async () => { throw new DictionaryUnavailableError('offline'); } };
  const empty = { id: 'empty', label: 'Empty', lookup: async () => [] };
  const good = { id: 'good', label: 'Good', lookup: async () => [entry] };

  assert.deepEqual(await new FallbackDictionaryProvider([down, empty, good]).lookup('출구'), [entry]);
  await assert.rejects(new FallbackDictionaryProvider([down]).lookup('출구'), DictionaryUnavailableError);
  assert.deepEqual(await new FallbackDictionaryProvider([down, empty]).lookup('출구'), []);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KrdictProvider } from '../server/modules/dictionary/providers/krdictProvider.ts';
import { DictionaryUnavailableError } from '../server/modules/dictionary/providers/DictionaryProvider.ts';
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

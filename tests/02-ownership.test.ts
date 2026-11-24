import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Browser, signedInBrowser, startServer, type TestServer } from './helpers.ts';

let server: TestServer;
let alice: Browser;
let bob: Browser;
let aliceCaptureId: number;
let aliceCardId: number;

before(async () => {
  server = await startServer();
  alice = await signedInBrowser(server.baseUrl, 'alice@test.com');
  bob = await signedInBrowser(server.baseUrl, 'bob@test.com');

  const capture = await alice.post('/captures', { text: '공릉역 2번 출구', placeLabel: 'Gongneung Station', lat: 37.6256, lng: 127.073 });
  aliceCaptureId = capture.body.capture.id;
  const card = await alice.post('/cards', { captureId: aliceCaptureId, term: '출구', meaning: 'exit' });
  aliceCardId = card.body.card.id;
});
after(() => server.close());

test("Bob's list does not include Alice's signs or words", async () => {
  const captures = await bob.get('/captures');
  const cards = await bob.get('/cards');
  assert.equal(captures.status, 200);
  assert.deepEqual(captures.body.captures, []);
  assert.deepEqual(cards.body.cards, []);
});

test("Bob cannot read Alice's sign or its photo by typing its id", async () => {
  assert.equal((await bob.get(`/captures/${aliceCaptureId}`)).status, 404);
  assert.equal((await bob.get(`/captures/${aliceCaptureId}/image`)).status, 404);
  assert.equal((await bob.get(`/cards/${aliceCardId}`)).status, 404);
  assert.equal((await bob.get(`/cards?captureId=${aliceCaptureId}`)).status, 404);
});

test("Bob cannot edit or delete Alice's sign or word", async () => {
  assert.equal((await bob.patch(`/captures/${aliceCaptureId}`, { text: 'hacked' })).status, 404);
  assert.equal((await bob.delete(`/captures/${aliceCaptureId}`)).status, 404);
  assert.equal((await bob.patch(`/cards/${aliceCardId}`, { meaning: 'hacked' })).status, 404);
  assert.equal((await bob.delete(`/cards/${aliceCardId}`)).status, 404);

  const stillThere = await alice.get(`/captures/${aliceCaptureId}`);
  assert.equal(stillThere.status, 200);
  assert.equal(stillThere.body.capture.text, '공릉역 2번 출구');
});

test("Bob cannot attach words to Alice's sign or review Alice's words", async () => {
  assert.equal((await bob.post('/cards', { captureId: aliceCaptureId, term: '역', meaning: 'station' })).status, 404);
  assert.equal((await bob.post('/reviews', { cardId: aliceCardId, grade: 'easy' })).status, 404);
});

test('an owner id sent by the browser is ignored; the session decides the owner', async () => {
  const sneaky = await bob.post('/captures', { text: '출입금지', ownerId: 1, owner_id: 1 });
  assert.equal(sneaky.status, 201);
  assert.equal((await alice.get(`/captures/${sneaky.body.capture.id}`)).status, 404, 'the new sign must belong to Bob');
  assert.equal((await bob.get(`/captures/${sneaky.body.capture.id}`)).status, 200);
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Browser, signedInBrowser, startServer, type TestServer } from './helpers.ts';

let server: TestServer;
before(async () => {
  server = await startServer();
});
after(() => server.close());

test('registering the same email twice returns 409', async () => {
  await signedInBrowser(server.baseUrl, 'dup@test.com');
  const again = await new Browser(server.baseUrl).post('/auth/register', { email: 'DUP@test.com', password: 'another-password' });
  assert.equal(again.status, 409);
});

test('registration validates every field on the server', async () => {
  const response = await new Browser(server.baseUrl).post('/auth/register', { email: 'not-an-email', password: 'short' });
  assert.equal(response.status, 400);
  assert.ok(response.body.error.fields.email);
  assert.ok(response.body.error.fields.password);
});

test('passwords are stored as bcrypt hashes, never in plain text', async () => {
  await signedInBrowser(server.baseUrl, 'hash@test.com', 'my-plain-password');
  const row = server.db.prepare('SELECT password_hash FROM users WHERE email = ?').get('hash@test.com') as { password_hash: string };
  assert.match(row.password_hash, /^\$2[aby]\$1\d\$/);
  assert.ok(!row.password_hash.includes('my-plain-password'));
});

test('SQL in user input is stored as plain text, not executed', async () => {
  const browser = await signedInBrowser(server.baseUrl, 'sql@test.com');
  const nasty = "'); DROP TABLE captures; --";
  const created = await browser.post('/captures', { text: nasty });
  assert.equal(created.status, 201);
  assert.equal(created.body.capture.text, nasty);
  assert.equal((await browser.get('/captures')).status, 200, 'the captures table must still exist');
});

test('a write without the security header is refused with 403 (CSRF)', async () => {
  const browser = await signedInBrowser(server.baseUrl, 'csrf@test.com');
  const response = await browser.request('POST', '/captures', { text: '금연' }, { csrfHeader: false });
  assert.equal(response.status, 403);
});

test('a duplicate word returns 409 and invalid ids return 400', async () => {
  const browser = await signedInBrowser(server.baseUrl, 'words@test.com');
  const capture = await browser.post('/captures', { text: '비상구' });
  const first = await browser.post('/cards', { captureId: capture.body.capture.id, term: '비상구', meaning: 'emergency exit' });
  const second = await browser.post('/cards', { captureId: capture.body.capture.id, term: '비상구', meaning: 'emergency exit' });
  assert.equal(first.status, 201);
  assert.equal(second.status, 409);
  assert.equal((await browser.get('/captures/not-a-number')).status, 400);
});

async function upload(browser: Browser, fields: Record<string, string>, withPhoto: boolean) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  if (withPhoto) {
    // The 8-byte PNG signature is enough for the server's format check.
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    form.set('image', new Blob([png], { type: 'image/png' }), 'sign.png');
  }
  const response = await fetch(`${server.baseUrl}/api/captures`, {
    method: 'POST',
    headers: { 'X-Requested-With': 'signpost', Cookie: browser.cookie ?? '' },
    body: form,
  });
  return { status: response.status, body: (await response.json()) as { capture: { highlight: unknown } } };
}

test('the full photo is kept with the box around the text', async () => {
  const browser = await signedInBrowser(server.baseUrl, 'photo@test.com');
  const box = { highlightX: '0.1', highlightY: '0.2', highlightWidth: '0.5', highlightHeight: '0.25' };

  const saved = await upload(browser, { text: '출구', ...box }, true);
  assert.equal(saved.status, 201);
  assert.deepEqual(saved.body.capture.highlight, { x: 0.1, y: 0.2, width: 0.5, height: 0.25 });

  const half = await upload(browser, { text: '출구', highlightX: '0.1' }, true);
  assert.equal(half.status, 400, 'a box needs all four sides');

  const outside = await upload(browser, { text: '출구', ...box, highlightX: '0.8' }, true);
  assert.equal(outside.status, 400, 'a box must fit inside the photo');

  const noPhoto = await upload(browser, { text: '출구', ...box }, false);
  assert.equal(noPhoto.status, 201);
  assert.equal(noPhoto.body.capture.highlight, null, 'a box without a photo is dropped');
});

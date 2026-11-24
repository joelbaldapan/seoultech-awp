import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Browser, startServer, type TestServer } from './helpers.ts';

let server: TestServer;
before(async () => {
  server = await startServer();
  await new Browser(server.baseUrl).post('/auth/register', { email: 'alice@test.com', password: 'correct-horse-battery' });
});
after(() => server.close());

test('an old session cookie stops working after logout', async () => {
  const browser = new Browser(server.baseUrl);
  await browser.post('/auth/login', { email: 'alice@test.com', password: 'correct-horse-battery' });
  const oldCookie = browser.cookie;
  assert.ok(oldCookie, 'login should set a session cookie');
  assert.equal((await browser.get('/auth/me')).status, 200);

  assert.equal((await browser.post('/auth/logout')).status, 200);

  const replay = new Browser(server.baseUrl);
  replay.cookie = oldCookie;
  assert.equal((await replay.get('/auth/me')).status, 401);
  assert.equal((await replay.get('/captures')).status, 401);
});

test('signing in issues a new session id (session fixation)', async () => {
  const browser = new Browser(server.baseUrl);
  browser.cookie = 'signpost.sid=s%3Aplanted-by-an-attacker.invalidsignature';
  await browser.post('/auth/login', { email: 'alice@test.com', password: 'correct-horse-battery' });
  assert.notEqual(browser.cookie, 'signpost.sid=s%3Aplanted-by-an-attacker.invalidsignature');
  assert.equal((await browser.get('/auth/me')).status, 200);
});

test('the session cookie is httpOnly and sameSite', async () => {
  const response = await fetch(`${server.baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'signpost' },
    body: JSON.stringify({ email: 'alice@test.com', password: 'correct-horse-battery' }),
  });
  const cookie = response.headers.get('set-cookie') ?? '';
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
});

test('private routes return 401 without a session', async () => {
  const anonymous = new Browser(server.baseUrl);
  for (const path of ['/auth/me', '/captures', '/cards', '/reviews/queue', '/dictionary/status']) {
    assert.equal((await anonymous.get(path)).status, 401, path);
  }
});

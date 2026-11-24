import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Browser, startServer, type TestServer } from './helpers.ts';

let server: TestServer;
before(async () => {
  server = await startServer();
  await new Browser(server.baseUrl).post('/auth/register', { email: 'alice@test.com', password: 'correct-horse-battery' });
});
after(() => server.close());

test('a wrong password returns 401', async () => {
  const response = await new Browser(server.baseUrl).post('/auth/login', { email: 'alice@test.com', password: 'wrong-password' });
  assert.equal(response.status, 401);
});

test('an unknown email returns the same 401 and the same message as a wrong password', async () => {
  const wrongPassword = await new Browser(server.baseUrl).post('/auth/login', { email: 'alice@test.com', password: 'wrong-password' });
  const unknownEmail = await new Browser(server.baseUrl).post('/auth/login', { email: 'nobody@test.com', password: 'wrong-password' });
  assert.equal(unknownEmail.status, 401);
  assert.equal(unknownEmail.body.error.message, wrongPassword.body.error.message, 'messages must not reveal which emails exist');
});

test('a failed login does not start a session', async () => {
  const browser = new Browser(server.baseUrl);
  await browser.post('/auth/login', { email: 'alice@test.com', password: 'wrong-password' });
  const me = await browser.get('/auth/me');
  assert.equal(me.status, 401);
});

test('the right password signs in', async () => {
  const browser = new Browser(server.baseUrl);
  const login = await browser.post('/auth/login', { email: 'ALICE@test.com', password: 'correct-horse-battery' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, 'alice@test.com');
  assert.equal((await browser.get('/auth/me')).status, 200);
});

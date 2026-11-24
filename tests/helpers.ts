import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.ts';
import { loadConfig } from '../server/config.ts';
import { openDatabase, type Db } from '../server/db/database.ts';
import { modules } from '../server/modules/index.ts';

export interface TestServer {
  baseUrl: string;
  db: Db;
  close(): Promise<void>;
}

/** Starts a real server on a free port with an in-memory database. */
export async function startServer(): Promise<TestServer> {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'signpost-test-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    SESSION_SECRET: 'test-secret-that-is-at-least-thirty-two-characters',
    DATABASE_PATH: ':memory:',
    UPLOAD_DIR: uploadDir,
  });
  const db = openDatabase(':memory:');
  const app = createApp({ config, db, modules, serveClient: false });
  const server = app.express.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    db,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          app.close();
          db.close();
          fs.rmSync(uploadDir, { recursive: true, force: true });
          resolve();
        });
      }),
  };
}

export interface ApiResponse<T = any> {
  status: number;
  body: T;
}

/** A browser stand-in: keeps the session cookie between requests, like a real tab. */
export class Browser {
  cookie: string | undefined;

  constructor(private readonly baseUrl: string) {}

  async request<T = any>(method: string, path: string, body?: unknown, options: { csrfHeader?: boolean } = {}): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {};
    if (options.csrfHeader !== false) headers['X-Requested-With'] = 'signpost';
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${this.baseUrl}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  }

  get = <T = any>(path: string) => this.request<T>('GET', path);
  post = <T = any>(path: string, body?: unknown) => this.request<T>('POST', path, body);
  patch = <T = any>(path: string, body: unknown) => this.request<T>('PATCH', path, body);
  delete = <T = any>(path: string) => this.request<T>('DELETE', path);
}

export async function signedInBrowser(baseUrl: string, email: string, password = 'correct-horse-battery'): Promise<Browser> {
  const browser = new Browser(baseUrl);
  const { status } = await browser.post('/auth/register', { email, password });
  if (status !== 201) throw new Error(`Could not register ${email}: ${status}`);
  return browser;
}

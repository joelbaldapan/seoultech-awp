import 'dotenv/config';
import { createApp } from '../server/app.ts';
import { loadConfig } from '../server/config.ts';
import { openDatabase } from '../server/db/database.ts';
import { AuthServiceKey } from '../server/modules/auth/auth.module.ts';
import { CaptureServiceKey } from '../server/modules/captures/captures.module.ts';
import { CardServiceKey } from '../server/modules/cards/cards.module.ts';
import { modules } from '../server/modules/index.ts';

/**
 * Invented demo data for the presentation: two test accounts with signs around
 * SeoulTech, Gongneung and Hongdae. No real people or real personal data.
 */
const PASSWORD = 'password123';
const DAY_MS = 24 * 60 * 60 * 1000;

interface DemoSign {
  text: string;
  place: string;
  lat: number;
  lng: number;
  /** [term, meaning, days until due (negative = overdue), reviews so far] */
  words: [string, string, number, number][];
}

const ALICE: DemoSign[] = [
  { text: '공릉역 2번 출구', place: 'Gongneung Station, exit 2', lat: 37.62565, lng: 127.07298, words: [['출구', 'exit', -1, 2], ['역', 'station', 4, 3]] },
  { text: '화장실은 2층에 있습니다', place: 'SeoulTech library, ground floor', lat: 37.63297, lng: 127.07781, words: [['화장실', 'restroom', -0.2, 1], ['층', 'floor (storey)', 2, 1]] },
  { text: '금연 구역', place: 'Dorm entrance', lat: 37.63176, lng: 127.07905, words: [['금연', 'no smoking', -2, 3], ['구역', 'zone, area', 0.5, 0]] },
  { text: '당기세요', place: 'Convenience store door, Gongneung-ro', lat: 37.62612, lng: 127.07462, words: [['당기다', 'to pull', -0.1, 0]] },
  { text: '주차 금지', place: 'Side street behind the station', lat: 37.62418, lng: 127.07605, words: [['주차', 'parking', 6, 2], ['금지', 'prohibited', -0.5, 1]] },
  { text: '분리수거를 해 주세요', place: 'Dorm kitchen', lat: 37.63158, lng: 127.07884, words: [['분리수거', 'sorting recycling', 1, 1]] },
  { text: '비상구', place: 'Hongik University Station', lat: 37.55719, lng: 126.92447, words: [['비상구', 'emergency exit', -3, 2]] },
  { text: '영업 중', place: 'Café on Eoulmadang-ro, Hongdae', lat: 37.55063, lng: 126.92154, words: [['영업', 'business (open)', 3, 1]] },
];

const BOB: DemoSign[] = [
  { text: '출입금지', place: 'Gyeongbokgung, staff gate', lat: 37.57961, lng: 126.97704, words: [['출입', 'entry and exit', -1, 0]] },
  { text: '엘리베이터 고장', place: 'Myeongdong building lobby', lat: 37.56369, lng: 126.98266, words: [['고장', 'broken, out of order', 2, 1]] },
];

async function main(): Promise<void> {
  // In production the seed runs on every start, but only adds the demo accounts when asked to.
  if (process.argv.includes('--if-enabled') && process.env.SEED_DEMO_ACCOUNTS !== 'true') return;

  const config = loadConfig();
  const db = openDatabase(config.databasePath);
  const app = createApp({ config, db, modules, serveClient: false });
  const auth = app.ctx.services.get(AuthServiceKey);
  const captures = app.ctx.services.get(CaptureServiceKey);
  const cards = app.ctx.services.get(CardServiceKey);

  const seedAccount = async (email: string, signs: DemoSign[]) => {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      console.log(`${email} already exists, skipping.`);
      return;
    }
    const user = await auth.register(email, PASSWORD);
    for (const sign of signs) {
      const capture = await captures.create(user.id, { text: sign.text, placeLabel: sign.place, lat: sign.lat, lng: sign.lng });
      for (const [term, meaning, dueInDays, repetitions] of sign.words) {
        const card = cards.create(user.id, { captureId: capture.id, term, meaning });
        cards.saveSchedule(user.id, card.id, {
          ease: 2.5,
          repetitions,
          intervalDays: repetitions === 0 ? 0 : Math.max(1, Math.abs(dueInDays) + repetitions),
          dueAt: new Date(Date.now() + dueInDays * DAY_MS).toISOString(),
        });
      }
    }
    console.log(`Created ${email} with ${signs.length} signs. Password: ${PASSWORD}`);
  };

  await seedAccount('alice@test.com', ALICE);
  await seedAccount('bob@test.com', BOB);

  app.close();
  db.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

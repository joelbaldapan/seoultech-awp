# Signpost

**Learn Korean from the signs on the streets you walk.** Photograph a sign, box the Korean, keep the words, and review them with spaced repetition, closest-first to wherever you are standing.

Final project for Advanced Web Programming, SeoulTech, Fall 2026.

## The problem

Exchange students in Seoul pass hundreds of Korean signs a day: subway exits, shop doors, notices in the dorm. Translation apps like Papago read a sign instantly, but the word is gone a minute later. Flashcard apps remember words, but strip away where you met them. Signpost keeps both: every word stays pinned to the place you found it, and comes back for review just before you would forget it.

## Team and contributions

| Member | Built |
| --- | --- |
| Joel Angelo Penales Baldapan ([@joelbaldapan](https://github.com/joelbaldapan)) | Everything: idea, API, database, React client, security tests, design |

## Features

- **Accounts**: register, sign in, sign out; sessions survive a server restart.
- **Scan a sign**: take or choose a photo, drag a box around the text, and read it with OCR in the browser (Tesseract.js, Korean + English). Fix anything it misread.
- **Find the words**: the text is split into words, particles and polite endings are stripped (화장실은 → 화장실, 당기세요 → 당기다), and each word is looked up for an English meaning (Wiktionary, or the Korean Learners' Dictionary first when a key is set). Pick which to keep and edit the meanings.
- **See the text in context**: the whole photo is saved with the box you drew; on the sign page and in review, "Highlight the text" dims everything around the box, and toggles back.
- **Pin the place**: taken from the photo's GPS when present, otherwise your current location; search for the place by name (OpenStreetMap), or tap the map. The place name fills in from the pin until you type your own.
- **Map**: every sign you scanned on a map; signs with words due are highlighted.
- **Review**: spaced repetition (SM-2) with Again / Hard / Good / Easy, showing the interval each button schedules. With location on, the words found nearest to you come first.
- **Manage**: search your signs, edit a sign's text, place and pin, edit or remove words, add words by hand, delete a sign with its words.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, React Router, Vite, TypeScript, plain CSS with custom properties |
| Map | Leaflet + react-leaflet, OpenStreetMap tiles |
| OCR | Tesseract.js (WebAssembly, runs in the browser) |
| API | Node.js, Express 5, TypeScript (run with `tsx`) |
| Database | SQLite via better-sqlite3 |
| Auth | express-session (SQLite-backed store), bcrypt (bcryptjs, cost 12) |
| Validation | zod |
| Security | helmet (CSP), express-rate-limit, custom CSRF header check |
| Dictionary | Wiktionary REST API (no key); 한국어기초사전 Open API (National Institute of Korean Language) first when a key is set |
| Tests | Node's built-in test runner |

## Setup

### GitHub Codespaces

1. Open the repository in a Codespace (the dev container installs Node 22 and runs `npm install`).
2. Create `.env` from the example and generate a session secret:
   ```bash
   cp .env.example .env
   node -e "console.log('SESSION_SECRET=' + require('crypto').randomBytes(48).toString('hex'))" >> .env
   ```
3. Optional: add the demo accounts and their signs:
   ```bash
   npm run seed
   ```
4. Start the app:
   ```bash
   npm start
   ```
5. Open the forwarded port 3000. To try camera and location on your phone, set the port's visibility to **Public** in the Ports tab (both need HTTPS, which Codespaces provides).

### Local machine

Same steps with Node 20.11 or newer: `npm install`, create `.env`, `npm start`, then open <http://localhost:3000>.

### Dictionary key (optional)

Meanings come from English Wiktionary with no setup. For learner-friendly entries from the National Institute of Korean Language, register for a free key at <https://krdict.korean.go.kr/openApi/openApiInfo> (50,000 requests a day) and set `KRDICT_API_KEY` in `.env`; KRDict is then tried first and Wiktionary fills any gaps. Lookups are cached in SQLite, so each word is fetched once.

### Deploying (Railway)

The repo deploys as a Docker image (`Dockerfile`, `railway.json`). SQLite and uploaded photos live on a volume mounted at `/data`, so they survive restarts.

1. In Railway, create a project from this GitHub repository.
2. Add a volume to the service, mounted at `/data`.
3. Set the variables: `SESSION_SECRET` (48 random bytes, as above), optionally `KRDICT_API_KEY`, and `SEED_DEMO_ACCOUNTS=true` to create the demo accounts on start (skip it for a clean app).
4. Generate a public domain in the service's networking settings.

Railway checks `/api/health` before switching traffic to a new deploy. On the free plan the service sleeps when idle and wakes on the next visit.

### Demo accounts (after `npm run seed`)

| Email | Password | Data |
| --- | --- | --- |
| alice@test.com | password123 | 8 signs around SeoulTech, Gongneung and Hongdae, 6 words due |
| bob@test.com | password123 | 2 signs in central Seoul |

All demo data is invented.

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Builds the client and starts the server on `PORT` (default 3000) |
| `npm run serve` | Starts the server without rebuilding |
| `npm run dev` | API with reload on :3000 and Vite on :5173 (proxying `/api`) |
| `npm test` | Runs every test in `tests/` |
| `npm run seed` | Adds the demo accounts |
| `npm run typecheck` | Type-checks the server, tests and client |

## API

Every route is under `/api` and returns JSON. Requests that change data must send the header `X-Requested-With: signpost` (see CSRF below). "Owner only" means the record is looked up with `WHERE id = ? AND owner_id = ?`, so another user's id returns 404.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | /api/auth/register | No | Create an account and sign in (201; 400 invalid; 409 email taken) |
| POST | /api/auth/login | No | Start a session (200; 401 with one message for any wrong email or password) |
| POST | /api/auth/logout | No | Destroy the session and clear the cookie |
| GET | /api/auth/me | Yes | The signed-in user |
| GET | /api/health | No | Liveness check used by the host |
| GET | /api/captures | Yes | Your signs, newest first (`limit`, `offset`) |
| POST | /api/captures | Yes | Save a sign: `text`, `placeLabel`, `lat`, `lng`, optional `image` (multipart) |
| GET | /api/captures/:id | Owner only | One sign |
| GET | /api/captures/:id/image | Owner only | The sign's photo (the box around its text comes with the sign as `highlight`) |
| PATCH | /api/captures/:id | Owner only | Change text, place name or pin |
| DELETE | /api/captures/:id | Owner only | Delete a sign, its photo and its words (204) |
| GET | /api/cards | Yes | Your words; `captureId` filters to one sign (owner only) |
| GET | /api/cards/summary | Yes | Counts of words and words due |
| POST | /api/cards | Yes | Keep a word from one of your signs (404 if the sign is not yours; 409 duplicate) |
| GET | /api/cards/:id | Owner only | One word |
| PATCH | /api/cards/:id | Owner only | Change the word or meaning |
| DELETE | /api/cards/:id | Owner only | Remove a word (204) |
| GET | /api/dictionary/status | Yes | Whether a dictionary is connected |
| POST | /api/dictionary/analyze | Yes | Split sign text into words and look them up |
| GET | /api/dictionary/lookup | Yes | Look up one word (`q`) |
| GET | /api/places/search | Yes | Find a place by name (`q`), preferring results near `lat`/`lng` |
| GET | /api/places/reverse | Yes | Name the spot at `lat`/`lng` (nearest named place, or road and area) |
| GET | /api/reviews/queue | Yes | Words due now, nearest first when `lat`/`lng` are sent |
| GET | /api/reviews | Yes | Your recent reviews |
| POST | /api/reviews | Yes | Grade a word (`cardId`, `grade`); 404 if the word is not yours |

## Database

```mermaid
erDiagram
  users ||--o{ captures : owns
  users ||--o{ cards : owns
  users ||--o{ reviews : owns
  captures ||--o{ cards : "words found on"
  cards ||--o{ reviews : "graded in"

  users {
    integer id PK
    text email UK
    text password_hash
    text created_at
  }
  captures {
    integer id PK
    integer owner_id FK
    text text
    text place_label
    real lat
    real lng
    text image_file
    real highlight_x
    real highlight_y
    real highlight_w
    real highlight_h
    text created_at
    text updated_at
  }
  cards {
    integer id PK
    integer owner_id FK
    integer capture_id FK
    text term
    text meaning
    text source_id
    real ease
    real interval_days
    integer repetitions
    text due_at
    text created_at
  }
  reviews {
    integer id PK
    integer owner_id FK
    integer card_id FK
    text grade
    real interval_days
    real lat
    real lng
    text reviewed_at
  }
```

Also: `sessions` (express-session store), `dictionary_cache` (one row per looked-up word), `geocode_cache` (recent place searches), and `schema_migrations` (which migrations have run). Foreign keys cascade on delete, and `(owner_id, term)` is unique so a word is learned once.

## How the requirements are met

| # | Where to look |
| --- | --- |
| R1 Browser + Express + DB in one project | `server/app.ts` serves `/api` and the built client from `dist/client` |
| R2 Related tables with foreign keys | `*.repository.ts` migrations: `captures.owner_id → users`, `cards.capture_id → captures`, `reviews.card_id → cards` |
| R3 Parameterised SQL | Every query in `server/modules/*/*.repository.ts` uses `?` placeholders; `tests/04` stores a SQL injection string as plain text |
| R4 Full CRUD on the main resource | `server/modules/captures/captures.routes.ts` (and the same for cards) |
| R5 Status codes | 200, 201, 204, 400, 401, 403, 404, 409, 413, 500 in `server/core/http/errors.ts` and `errorHandler.ts` |
| R6 Registration | `server/modules/auth/auth.schemas.ts` (zod) and `auth.service.ts` (409 on duplicate email) |
| R7 bcrypt, cost ≥ 10 | `server/modules/auth/passwordHasher.ts` (cost 12; 10 in tests for speed) |
| R8 Sessions | `server/app.ts` cookie settings; `auth.routes.ts` regenerates on login, destroys on logout; one login error message in `auth.service.ts` |
| R9 requireAuth | `server/core/security/requireAuth.ts`, applied to every private router |
| R10 Ownership | `currentUserId(req)` reads the session; every repository method takes `ownerId` and filters `WHERE owner_id = ?` |
| R11 fetch + textContent | `client/src/lib/http.ts` for every call; React renders all user text as text nodes, and no `innerHTML` or `dangerouslySetInnerHTML` is used anywhere |
| R12 Secrets and repo | `.env.example`, `.gitignore`; `server/config.ts` refuses to start with a secret under 32 characters |

## Security tests

```bash
npm test
```

Each test file starts its own server on a free port with an in-memory database, so nothing needs to be running first.

| File | Proves |
| --- | --- |
| `tests/01-invalid-login.test.ts` | A wrong password and an unknown email both return 401 with the same message, and neither starts a session |
| `tests/02-ownership.test.ts` | Bob cannot list, read, edit, delete, attach words to or review Alice's signs and words, even by typing ids; an `ownerId` in the body is ignored |
| `tests/03-session-logout.test.ts` | An old session cookie returns 401 after logout; login issues a new session id; the cookie is HttpOnly and SameSite |
| `tests/04-input-and-storage.test.ts` | Duplicate email is 409, every registration field is validated, passwords are bcrypt hashes, SQL in input is stored as text, writes without the CSRF header are 403 |
| `tests/05-scheduler.test.ts` | The SM-2 intervals and ease limits |
| `tests/06-dictionary.test.ts` | Parsing of KRDict and Wiktionary responses, the provider fallback chain, and the Korean tokenizer |
| `tests/07-places.test.ts` | Place search and reverse lookup results are parsed into short labels; both need a session and validate their input |

## Extensions

1. **Sign-to-flashcard pipeline (in depth).** Crop in a canvas, OCR in the browser, a rule-based Korean tokenizer on the server, dictionary lookup through a cached provider, then cards. Each stage sits behind an interface (`OcrEngine`, `Tokenizer`, `DictionaryProvider`) so it can be swapped without touching the others.
2. **Location-aware spaced repetition.** SM-2 scheduling (`server/modules/reviews/scheduling/sm2Scheduler.ts`) with a review queue ordered by distance from the learner (`queueOrdering.ts`, haversine distance in `server/core/geo.ts`).
3. **Security hardening.** Content-Security-Policy and other headers (helmet), rate limits on sign-in and dictionary lookups, CSRF protection through a required custom header, session fixation protection, timing-safe login for unknown emails, image type checked from the file's bytes, and photos re-encoded in the browser so their EXIF data is never uploaded.
4. **Persistent session store.** `server/core/session/sqliteSessionStore.ts`.
5. **Map.** Leaflet with OpenStreetMap tiles, plus a pin picker.
6. **Live deployment.** Docker image on Railway with a persistent volume and a health check.

## Architecture: adding a feature without editing existing ones

The server and the client are both organised as feature slices.

**Server.** Each folder in `server/modules/` is a `FeatureModule` (`server/core/module.ts`) that brings its own migrations, services and router. `server/app.ts` runs all migrations, lets each module register its services, then mounts each router at `/api/<basePath>`. Modules depend on each other only through service keys (`ServiceRegistry`), never through each other's internals.

To add, say, a `streaks` feature: create `server/modules/streaks/streaks.module.ts` and add it to the list in `server/modules/index.ts`. Nothing else changes.

**Client.** Each folder in `client/src/features/` exports an `AppFeature` (path, page, optional nav entry). `client/src/app/features.ts` lists them; the router and both navigation bars are generated from that list.

**Extension points (strategy interfaces):**

| Interface | Default | Swap in by |
| --- | --- | --- |
| `DictionaryProvider` | `WiktionaryProvider`, with `KrdictProvider` first when a key is set (`FallbackDictionaryProvider`), wrapped in `CachingDictionaryProvider` | Implement it and add it to the list in `dictionary.module.ts` |
| `Tokenizer` | `RuleBasedKoreanTokenizer` | A morphological analyser with the same interface |
| `Scheduler` | `Sm2Scheduler` | e.g. FSRS, chosen in `reviews.module.ts` |
| `QueueOrdering` | `nearbyFirst`, `dueFirst` | A new ordering object |
| `ImageStore` | `LocalDiskImageStore` | e.g. object storage |
| `Geocoder`, `ReverseGeocoder` | `NominatimGeocoder`, wrapped in `CachingGeocoder` | e.g. Kakao or Naver local search, in `places.module.ts` |
| `OcrEngine` (client) | `tesseractEngine` | e.g. a server-side vision model |
| `PasswordHasher` | `BcryptPasswordHasher` | e.g. argon2 |

Services receive their dependencies through the constructor, so each one can be tested with fakes.

## Known limitations

- **OCR accuracy.** Tesseract struggles with decorative fonts, glare and angled photos. Boxing just the text helps; the editable text step is there for the rest.
- **Tokenizer.** It strips common particles and polite endings but is not a full morphological analyser; irregular verbs (미세요 → 밀다) need a manual fix.
- **Location.** Web pages cannot track location in the background, so "nearby first" applies when you open the app, not as a notification when you walk past.
- **First scan.** The OCR engine and Korean model (a few MB) download from jsDelivr the first time; after that the browser caches them.
- **Map tiles.** OpenStreetMap's public tile server is fine for a class demo; a deployed version should use a tile provider with its own key.
- **Photos on disk.** Photos live in `data/uploads`, so they disappear with the Codespace; the Railway deployment keeps them on its volume.
- **Whole photos.** The full photo is kept so the sign can be seen in context, which means it can include passers-by. Photos are shrunk to 1600 px and stripped of metadata before upload, and only their owner can open them.

## Credits and AI tools

- **AI assistance:** Claude (Anthropic) was used to help design the architecture and to write code, tests, styles and this README.
- **Course code:** written from scratch, following the Week 11 Research Portal patterns (requireAuth, `WHERE owner_id = ?`, express-session).
- **Map data and place search** © OpenStreetMap contributors (ODbL), via the Nominatim search service.
- **Dictionary:** English Wiktionary (CC BY-SA 4.0) and 한국어기초사전 (Korean Learners' Dictionary), National Institute of Korean Language.
- **Libraries:** Tesseract.js, Leaflet, react-leaflet, exifr, Pretendard (SIL Open Font License), Lucide icons.
- **SM-2:** P. A. Wozniak, *Optimization of learning*, 1990.

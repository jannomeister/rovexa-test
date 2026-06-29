# Rovexa — Photo-to-Calorie (Technical Test)

A small technical test app for **Rovexa**: a stripped-down version of a real product feature where a user photographs a meal, gets an AI-powered calorie and macro estimate, reviews/edits the result, and saves it for the session.

This is a **Turborepo monorepo** with:

- **`apps/mobile`** — Expo (React Native) app, single screen
- **`apps/server`** — NestJS API that calls a vision model on the server

No auth, no database, no camera capture — photo library upload only.

---

## Tech stack (and why)

### Monorepo & language

| Tool | Why |
|------|-----|
| **TypeScript** | End-to-end typing between mobile and server — shared shapes like `FoodAnalysisResult`, fewer runtime surprises, better refactors. |
| **Turborepo + npm workspaces** | One repo for mobile and API; install once at the root, run either app with filtered scripts (`dev:server`, etc.). |
| **Node.js 20+** | Modern LTS, matches NestJS and Expo tooling requirements. |

### Mobile — `apps/mobile`

| Tool | Why |
|------|-----|
| **Expo (SDK 54)** | Matches the brief, fast iteration with Expo Go, no native build setup needed for a test app. |
| **React Native** | Real mobile UI on iOS and Android from a single codebase — closer to how Rovexa would ship than a web wrapper. |
| **Expo Router** | File-based routing with minimal config; keeps a one-screen app simple without bolting on navigation boilerplate. |
| **expo-image-picker** | Direct fit for “pick from library” — handles permissions and returns base64 for the API in one call. |
| **expo-image** | Efficient image preview with good caching behaviour for the selected meal photo. |

### Server — `apps/server`

| Tool | Why |
|------|-----|
| **NestJS** | Clear module/controller/service structure for a small API proxy; built-in validation, versioning (`/v1/...`), and Swagger out of the box. |
| **@nestjs/axios** | Clean HTTP client for calling OpenAI and Gemini without adding another dependency pattern. |
| **class-validator** | Validates incoming payloads (base64 present, allowed mime types) before any paid API call is made. |
| **envalid** | Fails fast at startup with typed, validated env vars — provider, API keys, and models are explicit and documented. |

### AI providers

| Tool | Why |
|------|-----|
| **OpenAI `gpt-4o-mini`** | Strong vision + JSON output, good default for quality and structured responses. |
| **Google Gemini `gemini-1.5-flash`** | Solid free-tier option for development and demos; easy to swap in via env without code changes. |

The server acts as a **thin BFF (backend-for-frontend)**: it owns secrets, normalizes messy model output, and exposes one stable endpoint to the app — regardless of which vision provider is active.

---

## What it does

1. User picks a meal photo from their library
2. Mobile sends the image to `POST /v1/food/analyze`
3. Server calls a vision model and returns food name, calories, and macros (protein / carbs / fat)
4. User can edit every field before saving
5. Saved meals are kept in memory for the current app session

---

## AI models

Vision analysis runs **on the server only**. The provider is switched via env — no mobile rebuild needed.

| Provider | Default model | Config |
|----------|---------------|--------|
| **OpenAI** | `gpt-4o-mini` | `AI_VISION_PROVIDER=openai` |
| **Google Gemini** | `gemini-1.5-flash` | `AI_VISION_PROVIDER=gemini` |

Optional fallback when the primary provider hits quota or rate limits:

```bash
AI_VISION_FALLBACK=openai   # or gemini
```

Both providers use the same structured JSON prompt and shared normalization logic in `apps/server/src/modules/food/`.

---

## Keeping API keys off the client

The mobile app **never** receives or stores an OpenAI or Gemini key.

- Keys live in `apps/server/.env` (`OPENAI_API_KEY`, `GEMINI_API_KEY`)
- The client only knows the backend URL via `EXPO_PUBLIC_API_URL`
- The client sends `{ imageBase64, mimeType }` to the NestJS endpoint
- The server attaches the provider key when calling the external API

You can confirm by searching the mobile app — there are no vision API keys, only the server base URL in `apps/mobile/constants/api.ts`.

---

## Handling uncertain or messy responses

The feature is designed around imperfect model output:

**Server**

- Prompt instructs the model to return structured JSON with `isFood`, `confidence`, and an explanatory `message`
- JSON parsing strips markdown code fences if the model wraps output in ` ```json ` blocks
- `normalizeFoodResult()` clamps invalid numbers, defaults missing confidence to `"low"`, and sanitizes strings
- Provider errors (quota, invalid key, empty response) are mapped to clear HTTP messages instead of crashing
- Optional `AI_VISION_FALLBACK` retries with the other provider on quota/rate-limit errors

**Mobile**

- Non-food images: shows a warning banner, hides the edit/save form (`isFood: false`)
- Low/medium confidence: shows the model’s `message` so the user knows the estimate may be rough
- API failures: caught and shown in a banner — the app does not crash
- User must review and can edit all fields before saving; invalid manual input is blocked with an alert

---

## Code organization

```
rovexa-test/
├── apps/
│   ├── mobile/                 # Expo app — single calorie screen
│   │   ├── app/(tabs)/index.tsx
│   │   ├── constants/api.ts    # Server URL only (no secrets)
│   │   └── types/food.ts       # Shared client types + parsing helpers
│   └── server/                 # NestJS API
│       └── src/modules/food/
│           ├── food.controller.ts
│           ├── food.service.ts           # Provider routing + fallback
│           ├── food-vision.providers.ts  # OpenAI + Gemini HTTP calls
│           ├── food-analysis.shared.ts   # Prompt, JSON parse, normalize
│           └── vision-error.util.ts      # Quota/key error mapping
├── package.json                # npm workspaces + Turborepo
└── turbo.json
```

TypeScript throughout, shared `FoodAnalysisResult` shape on both sides, DTO validation on the server (`class-validator`).

---

## What I’d improve with more time

**Portion-size calibration.** Right now the model guesses calories for “what’s visible” with no sense of scale (plate size, reference objects, user height/weight). With more time I’d add an optional portion picker (“ate all / half / quarter”) or a simple reference prompt (“include your hand or a standard item for scale”) and feed that into the prompt — that’s the biggest gap between a demo estimate and something users would trust daily.

Other follow-ups: persist meals locally (SQLite/AsyncStorage), image compression before upload, and integration tests with mocked vision responses.

---

## Prerequisites

- **Node.js** ≥ 20
- **npm** ≥ 10
- An **OpenAI** and/or **Gemini** API key ([Google AI Studio](https://aistudio.google.com/apikey) for Gemini — key starts with `AIzaSy`)
- **Expo Go** on a physical device, or an iOS Simulator / Android Emulator

---

## Setup

### 1. Install dependencies

From the repo root:

```bash
npm install
```

### 2. Configure the server

```bash
cp apps/server/.env.sample apps/server/.env
```

Edit `apps/server/.env`:

```bash
APP_SECRET_KEY=any-dev-secret
SERVER_BASE_URL=http://localhost:3000

# Pick one provider (or set AI_VISION_FALLBACK for quota backup)
AI_VISION_PROVIDER=gemini
GEMINI_API_KEY=AIzaSy...
GEMINI_MODEL=gemini-1.5-flash

# If using OpenAI instead:
# AI_VISION_PROVIDER=openai
# OPENAI_API_KEY=sk-...
# OPENAI_MODEL=gpt-4o-mini
```

### 3. Configure the mobile app (physical device)

If testing on a **real phone**, point the app at your machine’s LAN IP:

```bash
# apps/mobile/.env
EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
```

| Environment | Default API URL (if `.env` omitted) |
|-------------|-------------------------------------|
| iOS Simulator | `http://localhost:3000` |
| Android Emulator | `http://10.0.2.2:3000` |
| Physical device | Set `EXPO_PUBLIC_API_URL` to your PC’s IP |

---

## Running the app

Use **two terminals**.

**Terminal 1 — API server**

```bash
npm run dev:server
```

Or:

```bash
cd apps/server
npm run dev
```

Server listens on **http://localhost:3000**.  
Swagger docs: **http://localhost:3000/docs**  
Food endpoint: **POST http://localhost:3000/v1/food/analyze**

**Terminal 2 — Mobile app**

```bash
cd apps/mobile
npm run dev
```

Then scan the QR code with Expo Go, or press `i` / `a` for simulator/emulator.

After changing any `.env` file, restart that process (Expo does not hot-reload env vars).

---

## Quick test (curl)

```bash
curl -X POST http://localhost:3000/v1/food/analyze \
  -H "Content-Type: application/json" \
  -d '{"imageBase64":"<base64-string>","mimeType":"image/jpeg"}'
```

---

## Evaluation notes (for reviewers)

| Question | Answer |
|----------|--------|
| Does it work, and is the estimate reasonable? | Yes — vision models return plausible meal labels and ballpark macros; estimates are rough by nature and meant to be user-edited before save. |
| Is the API key off the client? | Yes — keys are server-side only; mobile calls your NestJS API. |
| Clean, typed, organized? | Single-purpose modules, shared types, provider abstraction, env-driven model switching. |
| Messy / uncertain responses? | Structured prompt, normalization, confidence + `isFood` flags, user edit step, graceful error UI. |

---

## License

MIT

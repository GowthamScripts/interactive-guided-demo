# Agent2

Agent2 is a Next.js application that discovers demo flows from a `component-map.json`, runs those flows with Playwright, streams live progress to the UI, and saves reusable demo script records locally.

## Features

- Upload `component-map.json`
- Upload optional `demo-flows-hint.json`
- Call an OpenAI-compatible model to discover flows
- Execute discovered steps in Playwright
- Stream run status and step progress in the browser
- Pause for manual OTP entry or auto-fill `000000`
- Save generated demo script records under `data/demo-scripts`

## Environment Variables

Create a `.env.local` file with:

```bash
OPENAI_API_KEY=your_api_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
PLAYWRIGHT_HEADLESS=false
```

Notes:

- `OPENAI_BASE_URL` is optional for the default OpenAI endpoint.
- Set `PLAYWRIGHT_HEADLESS=false` to run the browser visibly in local development.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm run lint
npm run test
npm run build
```

## Playwright Browser Setup

If Chromium is not installed yet, run:

```bash
npx playwright install chromium
```

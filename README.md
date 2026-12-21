# Hisaab Assistant

CSC337 Advanced Web Technologies · Assignments 3 and 4
Malik Saad Hayat · FA23-BCS-046

A bookkeeping assistant for shopkeepers who cannot easily read or write. The shopkeeper says
something like *"Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai"*. Hisaab understands
it, records a Rs 1,800 sale, takes 10 kg of sugar out of stock and replies by voice and text. If
something is missing or unclear, it asks instead of recording a wrong entry.

This is the Next.js version of the Assignment 3 prototype. The test chat runs the same pipeline
the WhatsApp number uses.

## Run it

Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parser and end-to-end flow tests
```

Use Chrome or Edge for voice: hold the mic button and speak. Replies are read aloud.
No API keys are needed. Without keys the browser does speech recognition and speech output and
the built-in rule parser understands Roman Urdu, Urdu script, Hindi and common Punjabi.

## Environment

Copy `.env.example` to `.env.local`.

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | Optional. Server speech-to-text, LLM parser and voice replies |
| `DATA_DIR` | Where PGlite keeps the database. `memory` on Vercel |

## Code map

```
app/
  page.js, components/      the test chat (Chat.jsx) and brand (Brand.jsx)
  api/message               one message through the pipeline
  api/state                 the books for the side panel
  api/config                which optional services are on
  api/admin/reset           clears every shop's books
lib/
  pipeline/                 per-shop queue and end-to-end message handling
  nlu/                      command schema, lexicon, normaliser, rule and LLM parsers
  dialogue/                 clarify / confirm / execute and reply templates
  business/                 ledger, reports, unit conversion
  db/                       PostgreSQL schema on PGlite (Postgres in WebAssembly)
  speech/                   optional server speech-to-text and text-to-speech
test/                       parser and flow tests
```

# Roulette (WebSocket backend + test client)

A lightweight TypeScript WebSocket roulette backend and a minimal browser test client.

**Project**: The server manages an in-memory roulette game, accepts bets over WebSocket, and broadcasts game state, bets, and spin results. Use `test.html` to manually test the WebSocket API.

**Files of interest**
- `src/server.ts` — WebSocket server (Elysia) and routing
- `src/gameEngine.ts` — core game logic and event emitter
- `src/types.ts` — shared TypeScript types
- `test.html` — simple browser client for manual testing

**Requirements**
- Bun for installs and running
- PowerShell or a POSIX shell for commands on your machine

**Install**

```powershell
npm install
# or with Bun
bun install
```

**Run (development)**

- With Bun (fast):

```powershell
bun src/server.ts
```

- With tsx:

```powershell
npx tsx src/server.ts
```

- With ts-node:

```powershell
npx ts-node src/server.ts
```

- Or compile then run:

```powershell
npx tsc
node dist/src/server.js
```

Server listens on `http://localhost:3000` and exposes a WebSocket endpoint at `ws://localhost:3000/ws`.

**WebSocket API (client -> server)**

- `getGameState`
  - Send: `{"event":"getGameState"}`
  - Server replies with `gameStateUpdate` (current phase, timer, last results).

- `placeBet`
  - Send: `{"event":"placeBet","data":{"amount":50,"selection":"red"}}`
  - Server replies with `betResponse` and `balanceUpdate`.

Notes: The server normalizes incoming frames and accepts text JSON, UTF-8 binary frames, Node `Buffer`, and some wrapper objects that contain a `data` payload.

**WebSocket Events (server -> client)**

- `gameStateUpdate` — current state of the game
- `balanceUpdate` — `{ balance: number }` per user
- `betResponse` — result of a placed bet
- `newBet` — broadcast of a new bet placed by any user
- `spinResult` — final spin result when a round completes

**Test with `test.html`**

1. Start the server.
2. Open `test.html` in a browser (double-click the file or serve it statically).
3. Use the buttons to `Get Game State` or `Place $50 Red Bet`.

The page contains additional console logging and a binary-send test helper to help debug message delivery and formats.


import { Elysia } from "elysia";
import { RouletteGame } from "./gameEngine";
import type { Bet } from "./types";

const game = new RouletteGame();

const app = new Elysia()
  .get("/", () => "OK")
  .ws("/ws", {
    open(ws) {
      console.log("New client connected");
      const wsData = ws.data as any;
      wsData.userId = crypto.randomUUID();

      ws.send(JSON.stringify({
        event: "gameStateUpdate",
        data: game.getState()
      }));

      ws.send(JSON.stringify({
        event: "balanceUpdate",
        data: { balance: game.getBalance(wsData.userId) }
      }));
    },
    message(ws, rawMessage) {
      const wsData = ws.data as any;

      let packet: any = null;

      if (rawMessage && typeof rawMessage === 'object' && 'event' in rawMessage) {
        packet = rawMessage as any;
      }

      let messageStr: string | undefined;

      if (!packet) {
        if (typeof rawMessage === "string") {
          messageStr = rawMessage;
        } else if (rawMessage instanceof Uint8Array) {
          messageStr = new TextDecoder().decode(rawMessage);
        } else if (rawMessage instanceof ArrayBuffer) {
          messageStr = new TextDecoder().decode(new Uint8Array(rawMessage));
        } else if (typeof Buffer !== "undefined" && Buffer.isBuffer(rawMessage)) {
          messageStr = rawMessage.toString();
        } else if (rawMessage && typeof rawMessage === "object" && "data" in rawMessage) {
          const inner = (rawMessage as any).data;

          if (typeof inner === "string") {
            messageStr = inner;
          } else if (inner instanceof Uint8Array) {
            messageStr = new TextDecoder().decode(inner);
          } else if (inner instanceof ArrayBuffer) {
            messageStr = new TextDecoder().decode(new Uint8Array(inner));
          } else if (typeof Buffer !== "undefined" && Buffer.isBuffer(inner)) {
            messageStr = inner.toString();
          } else if (inner && typeof inner === 'object') {

            if ('event' in rawMessage) {
              packet = rawMessage as any;
            } else {
              console.log("Received object with .data as plain object but no event key:", inner);
              return;
            }
          } else {
            console.log("Received object with unknown .data type:", inner && inner.constructor ? inner.constructor.name : typeof inner, inner);
            return;
          }
        } else {
          try {
            console.log("Received unknown rawMessage type:", rawMessage && rawMessage.constructor ? rawMessage.constructor.name : typeof rawMessage, Object.keys(rawMessage || {}).slice(0,10));
          } catch (e) {
            console.log("Received unknown rawMessage (could not inspect)");
          }
          return;
        }
      }

      try {
        const ctor = rawMessage && rawMessage.constructor ? rawMessage.constructor.name : typeof rawMessage;
        const preview = packet ? JSON.stringify(packet).slice(0,200) : (messageStr ? (messageStr.length > 200 ? messageStr.slice(0,200) + '...' : messageStr) : '<empty>');
        console.log(`Incoming WS message from ${wsData.userId} - type=${ctor} - content=${preview}`);
      } catch {
      }

      const wsDataLocal = wsData; 

      if (!packet) {
        try {
          packet = JSON.parse(messageStr!);
        } catch {
          return ws.send(JSON.stringify({ error: "Invalid JSON" }));
        }
      }

      const { event, data } = packet;

      if (event === "getGameState") {
        return ws.send(JSON.stringify({
          event: "gameStateUpdate",
          data: game.getState()
        }));
      }

      if (event === "placeBet") {
        const bet: Bet = {
          userId: wsData.userId,
          amount: data.amount,
          selection: data.selection
        };

        const result = game.placeBet(bet);

        ws.send(JSON.stringify({
          event: "betResponse",
          data: result
        }));

        ws.send(JSON.stringify({
          event: "balanceUpdate",
          data: { balance: game.getBalance(wsData.userId) }
        }));

        return;
      }

      ws.send(JSON.stringify({ error: "Unknown event" }));
    },
    close(ws) {
      console.log("Client disconnected:", (ws.data as any).userId);
    }
  });


game.on("stateUpdate", (state) => {
  app.server?.publish("/ws", JSON.stringify({
    event: "gameStateUpdate",
    data: state
  }));
});

game.on("newBet", (bet) => {
  app.server?.publish("/ws", JSON.stringify({
    event: "newBet",
    data: bet
  }));
});

game.on("spinResult", (spinData) => {
  app.server?.publish("/ws", JSON.stringify({
    event: "spinResult",
    data: spinData
  }));
});

app.listen({
  port: 3000,
  hostname: "0.0.0.0",
});

console.log("🎰 Roulette backend on http://localhost:3000");

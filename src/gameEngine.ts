import { EventEmitter } from "events";
import crypto from "crypto";
import {
  Bet,
  BetSelection,
  GamePhase,
  GameState,
  PayoutResult,
  SpinResultPayload,
} from "./types";

const BETTING_DURATION = 60; // seconds
const SPINNING_DURATION = 5;
const PAYOUT_DURATION = 10;

const RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const DEFAULT_BALANCE = 1000;

export class RouletteGame extends EventEmitter {
  private phase: GamePhase = "betting";
  private timer = BETTING_DURATION;

  private winningNumber: number | null = null;
  private lastWinningNumber: number | null = null;
  private lastWinningColor: "red" | "black" | "green" | null = null;

  private bets = new Map<string, Bet[]>(); // userId → bets
  private balances = new Map<string, number>(); // userId → balance

  constructor() {
    super();
    setInterval(() => this.tick(), 1000);
  }

  /** ───────────────────────────
   * PUBLIC API
   * ─────────────────────────── */

  getState(): GameState {
    return {
      phase: this.phase,
      timer: this.timer,
      winningNumber: this.winningNumber,
      lastWinningNumber: this.lastWinningNumber,
      lastWinningColor: this.lastWinningColor,
    };
  }

  getBalance(userId: string): number {
    if (!this.balances.has(userId)) {
      this.balances.set(userId, DEFAULT_BALANCE);
    }
    return this.balances.get(userId)!;
  }

  placeBet(bet: Bet) {
    if (this.phase !== "betting")
      return { ok: false, error: "Betting is closed." };

    if (bet.amount <= 0)
      return { ok: false, error: "Invalid amount." };

    const balance = this.getBalance(bet.userId);
    if (balance < bet.amount)
      return { ok: false, error: "Insufficient funds." };

    this.balances.set(bet.userId, balance - bet.amount);

    const userBets = this.bets.get(bet.userId) ?? [];
    userBets.push(bet);
    this.bets.set(bet.userId, userBets);

    this.emit("newBet", bet);
    return { ok: true };
  }

  /** ───────────────────────────
   * GAME LOOP
   * ─────────────────────────── */

  private tick() {
    this.timer--;
    if (this.timer <= 0) this.advancePhase();
    this.emit("stateUpdate", this.getState());
  }

  private advancePhase() {
    if (this.phase === "betting") {
      this.phase = "spinning";
      this.timer = SPINNING_DURATION;

      this.winningNumber = crypto.randomInt(0, 37);
      const color = this.getColor(this.winningNumber);

      this.lastWinningNumber = this.winningNumber;
      this.lastWinningColor = color;

    } else if (this.phase === "spinning") {
      this.phase = "payout";
      this.timer = PAYOUT_DURATION;

      const payload = this.calculatePayouts();
      this.emit("spinResult", payload);

    } else {
      this.phase = "betting";
      this.timer = BETTING_DURATION;

      this.bets.clear();
      this.winningNumber = null;
    }
  }

  /** ───────────────────────────
   * GAME LOGIC
   * ─────────────────────────── */

  private getColor(n: number): "red" | "black" | "green" {
    if (n === 0) return "green";
    return RED_NUMBERS.has(n) ? "red" : "black";
  }

  private isWinningBet(sel: BetSelection, n: number) {
    if (typeof sel === "number") return sel === n;
    if (n === 0) return false;

    if (sel === "red") return this.getColor(n) === "red";
    if (sel === "black") return this.getColor(n) === "black";
    if (sel === "odd") return n % 2 === 1;
    if (sel === "even") return n % 2 === 0;
    return false;
  }

  private multiplier(sel: BetSelection) {
    return typeof sel === "number" ? 35 : 1;
  }

  private calculatePayouts(): SpinResultPayload {
    const n = this.winningNumber;
    if (n === null) throw new Error("No winning number.");

    const color = this.getColor(n);
    const payouts: PayoutResult[] = [];

    for (const [userId, bets] of this.bets.entries()) {
      let total = 0;

      for (const bet of bets) {
        if (this.isWinningBet(bet.selection, n)) {
          total += bet.amount * this.multiplier(bet.selection) + bet.amount;
        }
      }

      if (total > 0) {
        const newBalance = this.getBalance(userId) + total;
        this.balances.set(userId, newBalance);

        payouts.push({ userId, amountWon: total, newBalance });
      }
    }

    return { winningNumber: n, winningColor: color, payouts };
  }
}

export type GamePhase = "betting" | "spinning" | "payout";

export type BetSelection = "red" | "black" | "odd" | "even" | number;

export interface WebSocketData {
  userId: string;
}

export interface Bet {
  userId: string;
  amount: number;
  selection: BetSelection;
}

export interface GameState {
  phase: GamePhase;
  timer: number;
  winningNumber: number | null;
  lastWinningNumber: number | null;
  lastWinningColor: "red" | "black" | "green" | null;
}

export interface PayoutResult {
  userId: string;
  amountWon: number;
  newBalance: number;
}

export interface SpinResultPayload {
  winningNumber: number;
  winningColor: "red" | "black" | "green";
  payouts: PayoutResult[];
}

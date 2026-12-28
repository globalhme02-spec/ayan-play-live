import { createContext, useContext, type PropsWithChildren } from "react";

/** All playable game keys shared with the server settings (32 games). */
export const GAME_IDS = [
  "crash", "slots", "fishing", "wheel", "reaction", "roulette", "blackjack", "baccarat",
  "dice", "keno", "mines", "plinko", "dragontiger", "andarbahar", "teenpatti",
  "coinflip", "hilo", "sicbo", "limbo", "towers", "keno80", "war", "sevenupdown",
  "colorwheel", "numberrush", "diceroll", "fruitslots", "hilodice", "cardmatch",
  "treasure", "targetshot", "lucky7",
] as const;
export type GameId = (typeof GAME_IDS)[number];

export type PublicGameSettings = {
  startingBalance: number;
  minStake: number;
  maxStake: number;
  refillAmount: number;
  refillThreshold: number;
  fishingSessionSeconds: number;
  animationSpeed: number;
  profitFactor: number;
  /** Game keys the owner switched off (server-enforced). Empty = all enabled. */
  disabledGames: GameId[];
};

export const DEFAULT_PUBLIC_GAME_SETTINGS: PublicGameSettings = {
  startingBalance: 1000,
  minStake: 10,
  maxStake: 10000,
  refillAmount: 500,
  refillThreshold: 500,
  fishingSessionSeconds: 30,
  animationSpeed: 1,
  profitFactor: 1,
  disabledGames: [],
};

const PublicSettingsContext = createContext<PublicGameSettings>(DEFAULT_PUBLIC_GAME_SETTINGS);

export function PublicSettingsProvider({
  value,
  children,
}: PropsWithChildren<{ value: PublicGameSettings }>) {
  return <PublicSettingsContext.Provider value={value}>{children}</PublicSettingsContext.Provider>;
}

export function usePublicGameSettings() {
  return useContext(PublicSettingsContext);
}

/** Scale presentation timing only; it never changes server outcomes or payout math. */
export function motionDuration(baseMs: number, speed: number) {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return 0;
  }
  const boundedSpeed = Math.max(0.5, Math.min(1.5, speed));
  return Math.max(0, Math.round(baseMs / boundedSpeed));
}

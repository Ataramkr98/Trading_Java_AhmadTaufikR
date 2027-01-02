import { create } from "zustand";
import { defaultWatchlist, initialPositions, quotes } from "./mockData";
import { deleteJson, portfolioDemo, postJson } from "./apiClient";
import type { AppTab, OrderConfirmation, OrderSide, Position } from "./types";

interface PulseState {
  activeTab: AppTab;
  watchlist: string[];
  positions: Position[];
  setActiveTab: (tab: AppTab) => void;
  setWatchlist: (symbols: string[]) => void;
  setPositions: (positions: Position[]) => void;
  removePosition: (id: string) => void;
  addToWatchlist: (symbol: string) => void;
  removeFromWatchlist: (symbol: string) => void;
  addFilledPosition: (confirmation: OrderConfirmation) => void;
}

export const usePulseStore = create<PulseState>((set) => ({
  activeTab: "home",
  watchlist: defaultWatchlist,
  positions: portfolioDemo ? initialPositions : [],
  setActiveTab: (activeTab) => set({ activeTab }),
  setWatchlist: (watchlist) => set({ watchlist }),
  setPositions: (positions) => set({ positions }),
  removePosition: (id) => set((state) => ({ positions: state.positions.filter((p) => p.id !== id) })),
  addToWatchlist: (symbol) =>
    set((state) => {
      if (state.watchlist.includes(symbol)) return state;
      void postJson("/watchlists/items", { symbol }).catch(() => undefined);
      return { watchlist: [...state.watchlist, symbol] };
    }),
  removeFromWatchlist: (symbol) =>
    set((state) => {
      if (!state.watchlist.includes(symbol)) return state;
      void deleteJson(`/watchlists/items/${encodeURIComponent(symbol)}`).catch(() => undefined);
      return { watchlist: state.watchlist.filter((item) => item !== symbol) };
    }),
  addFilledPosition: (confirmation) => set((state) => {
    const { id, symbol, quantity, filledPrice, timestamp } = confirmation;
    const quote = quotes[symbol];
    const units = quote.contractSize * quantity;
    const pnl = (quote.last - filledPrice) * units * (confirmation.side === "BUY" ? 1 : -1);
    const position = {
      id, symbol, side: confirmation.side as OrderSide, quantity, openPrice: filledPrice,
      currentPrice: quote.last, unrealizedPnl: Number(pnl.toFixed(2)),
      margin: Number((filledPrice * units * 0.01).toFixed(2)), openedAt: timestamp,
    };
    return { positions: [position, ...state.positions] };
  }),
}));

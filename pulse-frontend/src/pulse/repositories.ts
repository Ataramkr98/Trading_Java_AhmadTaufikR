import { candlesFor, courses as bundledCourses, hydrateMarketData, primeQuoteFromSymbol, quotes, symbolCatalog, traders as bundledTraders } from "./mockData";
import { deleteJson, getJson, mapTimeframe, portfolioDemo, postJson } from "./apiClient";
import { calculateOrderPreview, orderDraftSchema } from "./logic";
import { usePulseStore } from "./store";
import type {
  Candle,
  CopySettings,
  Course,
  MarketRepository,
  OrderDraft,
  OrderHistoryItem,
  OrderConfirmation,
  OrderPreview,
  PortfolioRepository,
  PortfolioSummary,
  Position,
  Quote,
  SymbolInfo,
  TradingRepository,
  Trader,
} from "./types";

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

let hydration: Promise<void> | null = null;
const demoOrders: OrderHistoryItem[] = [];
const closedPositions: Position[] = [];
const demoCopies = new Map<string, CopySettings>();

function demoSummary(): PortfolioSummary {
  const balance = 10000 + closedPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  const positions = usePulseStore.getState().positions;
  const dailyPnl = positions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  const marginUsed = positions.reduce((sum, p) => sum + p.margin, 0);
  const equity = balance + dailyPnl;
  return {
    balance, equity, dailyPnl, marginUsed, freeMargin: equity - marginUsed,
    dailyPnlPct: balance ? dailyPnl * 100 / balance : 0,
    marginLevel: marginUsed ? equity * 100 / marginUsed : 0,
  };
}

export function ensureBackendData(): Promise<void> {
  if (portfolioDemo) return Promise.resolve();
  hydration ??= (async () => {
    try {
      const [symbolList, leaderboard, watchlists, courses, equityCurve, positions] = await Promise.all([
        getJson<SymbolInfo[]>("/market/symbols"),
        getJson<Trader[]>("/copy/leaderboard?sort=roi"),
        getJson<{ id: string; name: string; symbols: string[] }[]>("/watchlists"),
        getJson<Course[]>("/academy/courses"),
        getJson<number[]>("/portfolio/equity-curve"),
        getJson<Position[]>("/positions"),
      ]);
      const quoteList = symbolList.length
        ? await postJson<Quote[]>("/market/quotes", { symbols: symbolList.map((item) => item.symbol) })
        : [];
      hydrateMarketData({ quotes: quoteList, symbolCatalog: symbolList, traders: leaderboard, courses, equityCurve, watchlist: watchlists[0]?.symbols });
      usePulseStore.getState().setWatchlist(watchlists[0]?.symbols ?? []);
      usePulseStore.getState().setPositions(positions);
    } catch {
      hydration = null; // allow retry on next call; mock data stays in place
    }
  })();
  return hydration;
}

export const marketRepository: MarketRepository = {
  async getQuotes(symbols) {
    await ensureBackendData();
    try {
      const fetched = await postJson<Quote[]>("/market/quotes", { symbols });
      for (const quote of fetched) {
        primeQuoteFromSymbol({ symbol: quote.symbol, name: quote.name, category: quote.category, digits: quote.digits, minLot: quote.minLot, contractSize: quote.contractSize });
      }
      hydrateMarketData({ quotes: fetched });
      return fetched;
    } catch {
      return symbols.map((symbol) => quotes[symbol]).filter(Boolean);
    }
  },
  async getQuote(symbol) {
    await ensureBackendData();
    try {
      const quote = await getJson<Quote>(`/market/quote/${encodeURIComponent(symbol)}`);
      hydrateMarketData({ quotes: [quote] });
      return quote;
    } catch (error) {
      const fallback = quotes[symbol];
      if (!fallback) throw error;
      return fallback;
    }
  },
  async getCandles(symbol, timeframe) {
    await ensureBackendData();
    try {
      return await getJson<Candle[]>(`/market/ohlcv/${encodeURIComponent(symbol)}?tf=${mapTimeframe(timeframe)}&limit=16`);
    } catch {
      await wait(60);
      return candlesFor(symbol, timeframe);
    }
  },
  async searchSymbols(query) {
    await ensureBackendData();
    try {
      return await getJson<SymbolInfo[]>(`/market/search?q=${encodeURIComponent(query)}`);
    } catch {
      await wait(60);
      const normalized = query.trim().toLowerCase();
      return symbolCatalog.filter((item) => !normalized || item.symbol.toLowerCase().includes(normalized) || item.name.toLowerCase().includes(normalized));
    }
  },
};

export const tradingRepository: TradingRepository = {
  async previewOrder(input) {
    if (portfolioDemo) {
      const draft = orderDraftSchema.parse(input);
      const quote = quotes[draft.symbol];
      if (!quote) throw new Error("Unknown symbol");
      return calculateOrderPreview(draft, quote, demoSummary().freeMargin);
    }
    await ensureBackendData();
    return postJson<OrderPreview>("/orders/preview", { ...input });
  },
  async placeOrder(input) {
    if (portfolioDemo) {
      const preview = await tradingRepository.previewOrder(input);
      if (!preview.isValid) throw new Error(preview.error);
      const quote = quotes[input.symbol];
      const filledPrice = input.side === "BUY" ? quote.ask : quote.bid;
      const id = crypto.randomUUID();
      const timestamp = new Date().toISOString();
      const filled = input.orderType === "MARKET";
      const status = filled ? "FILLED" : "PENDING";
      demoOrders.unshift({
        id, symbol: input.symbol, side: input.side, orderType: input.orderType,
        quantity: input.quantity, status, placedAt: timestamp,
        filledQty: filled ? input.quantity : null, avgFillPrice: filled ? filledPrice : null,
      });
      return { id, symbol: input.symbol, side: input.side, quantity: input.quantity, filledPrice, timestamp, status };
    }
    await ensureBackendData();
    const confirmation = await postJson<OrderConfirmation>("/orders", { ...input });
    try {
      await tradingRepository.getPositions(); // refresh open positions into the store
    } catch {
      // offline prototype keeps the optimistic position from the store
    }
    return confirmation;
  },
  async getPositions() {
    await ensureBackendData();
    try {
      const positions = await getJson<Position[]>("/positions");
      usePulseStore.getState().setPositions(positions);
      return positions;
    } catch {
      return usePulseStore.getState().positions;
    }
  },
  async closePosition(id, quantity) {
    if (portfolioDemo) {
      const store = usePulseStore.getState();
      const position = store.positions.find(item => item.id === id);
      if (!position) throw new Error("Position is already closed");
      const amount = quantity ?? position.quantity;
      if (amount <= 0 || amount > position.quantity) throw new Error("Invalid close quantity");
      const fraction = amount / position.quantity;
      const net = Number((position.unrealizedPnl * fraction - amount * 2).toFixed(2));
      closedPositions.unshift({ ...position, quantity: amount, unrealizedPnl: net });
      if (amount === position.quantity) {
        store.removePosition(id);
      } else {
        store.setPositions(store.positions.map(item => item.id === id
          ? { ...item, quantity: item.quantity - amount, margin: item.margin * (1 - fraction),
              unrealizedPnl: item.unrealizedPnl * (1 - fraction) }
          : item));
      }
      return;
    }
    await postJson<void>(`/positions/${encodeURIComponent(id)}/close`, quantity ? { quantity } : undefined);
    try {
      await tradingRepository.getPositions();
    } catch {
      usePulseStore.getState().removePosition(id);
    }
  },
  async getClosedPositions() {
    if (portfolioDemo) return [...closedPositions];
    await ensureBackendData();
    try {
      return await getJson<Position[]>("/positions/closed");
    } catch {
      return [];
    }
  },
  async getOrders() {
    if (portfolioDemo) return [...demoOrders];
    await ensureBackendData();
    return getJson<OrderHistoryItem[]>("/orders");
  },
  async cancelOrder(id: string) {
    if (portfolioDemo) {
      const order = demoOrders.find(item => item.id === id && item.status === "PENDING");
      if (!order) throw new Error("No pending order found");
      order.status = "CANCELLED";
      return;
    }
    await deleteJson<void>(`/orders/${encodeURIComponent(id)}`);
  },
};

export const portfolioRepository: PortfolioRepository = {
  async getSummary() {
    if (portfolioDemo) return demoSummary();
    await ensureBackendData();
    return getJson<PortfolioSummary>("/portfolio/summary");
  },
  async getEquityCurve() {
    if (portfolioDemo) return demoCurve();
    await ensureBackendData();
    return getJson<number[]>("/portfolio/equity-curve");
  },
  async getStats() {
    if (portfolioDemo) return demoStats();
    await ensureBackendData();
    return getJson<import("./types").PortfolioStats>("/portfolio/stats");
  },
};

function demoCurve() {
  let balance = 10000;
  const history = closedPositions.slice().reverse().map(position => balance += position.unrealizedPnl);
  return [10000, ...history, demoSummary().equity];
}

function demoStats() {
  const results = closedPositions.map(position => position.unrealizedPnl);
  const wins = results.filter(net => net > 0);
  const losses = results.filter(net => net < 0);
  const gain = wins.reduce((sum, net) => sum + net, 0);
  const loss = losses.reduce((sum, net) => sum - net, 0);
  let peak = 0;
  let maxDrawdown = 0;
  for (const value of demoCurve()) {
    peak = Math.max(peak, value);
    maxDrawdown = Math.max(maxDrawdown, (peak - value) * 100 / peak);
  }
  return {
    closedTrades: results.length, winRate: results.length ? wins.length * 100 / results.length : 0,
    profitFactor: loss ? gain / loss : null, maxDrawdown,
    avgWin: wins.length ? gain / wins.length : 0, avgLoss: losses.length ? loss / losses.length : 0,
  };
}

export const academyRepository = {
  async getCourses() {
    if (portfolioDemo) return [...bundledCourses];
    await ensureBackendData();
    return getJson<Course[]>("/academy/courses");
  },
  async completeLesson(courseId: string, lessonIndex: number) {
    if (portfolioDemo) {
      const index = bundledCourses.findIndex(item => item.id === courseId);
      const course = bundledCourses[index];
      if (!course || lessonIndex !== course.completed || lessonIndex >= course.lessons) throw new Error("Invalid lesson");
      bundledCourses[index] = { ...course, completed: lessonIndex + 1 };
      return { ok: true };
    }
    return postJson<{ ok: boolean }>(`/academy/lessons/${encodeURIComponent(courseId)}/complete`, { lessonIndex });
  },
};

export const copyTradingRepository = {
  async subscriptions() {
    if (portfolioDemo) return [...demoCopies].map(([traderId, settings]) => ({ id: traderId, traderId, ...settings }));
    const rows = await getJson<Array<CopySettings & { id: string; traderId: string; copyMode: CopySettings["mode"] }>>("/copy/my-copies");
    return rows.map(row => ({ ...row, mode: row.copyMode }));
  },
  async unfollow(id: string) {
    if (portfolioDemo) demoCopies.delete(id);
    else await deleteJson<void>(`/copy/follow/${encodeURIComponent(id)}`);
  },
  async getLeaderboard(sort: "roi" | "winRate" | "followers") {
    if (portfolioDemo) return [...bundledTraders].sort((a, b) => b[sort] - a[sort]);
    await ensureBackendData();
    const traders = await getJson<Trader[]>(`/copy/leaderboard?sort=${sort}`);
    if (sort === "roi") hydrateMarketData({ traders });
    return traders;
  },
  async followTrader(traderId: string, settings: CopySettings) {
    if (portfolioDemo) {
      demoCopies.set(traderId, { ...settings });
      return;
    }
    await postJson<void>("/copy/follow", {
      traderId,
      mode: settings.mode,
      fixedAmount: settings.fixedAmount,
      maxLoss: settings.maxLoss,
      maxPositionSize: settings.maxPositionSize,
    });
  },
};

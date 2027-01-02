import { zodResolver } from "@hookform/resolvers/zod";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  ActivityLogIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BellIcon,
  CaretSortIcon,
  CheckIcon,
  ChevronRightIcon,
  DashboardIcon,
  DotsHorizontalIcon,
  GearIcon,
  HomeIcon,
  LightningBoltIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  MixIcon,
  PersonIcon,
  PieChartIcon,
  PlusIcon,
  ReaderIcon,
  ReloadIcon,
  RocketIcon,
} from "@radix-ui/react-icons";
import { useForm } from "react-hook-form";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BottomSheet, KeyboardInput, MobileScroll, useKeyboard } from "./mobile";
import { quotes, symbolCatalog } from "./pulse/mockData";
import { portfolioDemo } from "./pulse/apiClient";
import { calculateOrderPreview, formatMoney, formatPrice, formatSignedMoney, formatSignedPercent, orderDraftSchema, sortWatchlist, validateCopySettings } from "./pulse/logic";
import { academyRepository, copyTradingRepository, marketRepository, portfolioRepository, tradingRepository } from "./pulse/repositories";
import { usePulseStore } from "./pulse/store";
import { trackPulseEvent } from "./pulse/analytics";
import { getPreferences, usePreferences } from "./pulse/preferences";
import { UtilitySheet, type UtilitySheetKind } from "./pulse/UtilitySheet";
import type { AppTab, CopySettings, OrderConfirmation, OrderDraft, OrderSide, OrderType, Quote, Trader } from "./pulse/types";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });

function refreshPortfolio() {
  for (const key of ["portfolio-summary", "equity-curve", "portfolio-stats", "orders"]) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export default function Prototype() {
  return <QueryClientProvider client={queryClient}><PulseApp /></QueryClientProvider>;
}

function PulseApp() {
  const [started, setStarted] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderSide, setOrderSide] = useState<OrderSide>("BUY");
  const [addSymbolOpen, setAddSymbolOpen] = useState(false);
  const [selectedTrader, setSelectedTrader] = useState<Trader | null>(null);
  const [utilitySheet, setUtilitySheet] = useState<UtilitySheetKind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const addFilledPosition = usePulseStore((state) => state.addFilledPosition);
  const setActiveTab = usePulseStore((state) => state.setActiveTab);
  const prefs = usePreferences();

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!started) return <WelcomeScreen onStart={() => { trackPulseEvent("demo_started"); setStarted(true); }} />;

  const openOrder = (symbol: string, side: OrderSide) => { setSelectedSymbol(symbol); setOrderSide(side); setOrderOpen(true); };
  const handleFilled = (confirmation: OrderConfirmation) => {
    const pending = confirmation.status === "PENDING";
    if (!pending && portfolioDemo) addFilledPosition(confirmation);
    trackPulseEvent(pending ? "order_placed_pending" : "order_filled", {
      symbol: confirmation.symbol, side: confirmation.side, quantity: confirmation.quantity,
    });
    refreshPortfolio();
    setToast(`${confirmation.symbol} ${pending ? "order pending" : "order filled"}`);
  };

  return <div className="pulse-root" data-reduced-motion={prefs.reducedMotion}>
    {selectedSymbol ? <SymbolDetailScreen symbol={selectedSymbol} onBack={() => setSelectedSymbol(null)} onTrade={(side) => openOrder(selectedSymbol, side)} onToast={setToast} /> : <MainShell onSelectSymbol={setSelectedSymbol} onOpenAddSymbol={() => setAddSymbolOpen(true)} onOpenTrader={setSelectedTrader} onToast={setToast} onOpenUtilitySheet={setUtilitySheet} />}
    <AddSymbolSheet open={addSymbolOpen} onOpenChange={setAddSymbolOpen} onToast={setToast} />
    <OrderSheet open={orderOpen} symbol={selectedSymbol ?? "EURUSD"} initialSide={orderSide} onOpenChange={setOrderOpen} onFilled={handleFilled} onViewPortfolio={() => { setOrderOpen(false); setSelectedSymbol(null); setActiveTab("portfolio"); }} />
    <CopyDetailsSheet open={Boolean(selectedTrader)} trader={selectedTrader} onOpenChange={(open) => { if (!open) setSelectedTrader(null); }} onToast={setToast} />
    <UtilitySheet kind={utilitySheet} onOpenChange={(open) => { if (!open) setUtilitySheet(null); }} />
    {toast ? <div className="pulse-toast" role="status"><CheckIcon /><span>{toast}</span></div> : null}
  </div>;
}

function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return <div className="welcome-screen">
    <div className="welcome-mark"><ActivityLogIcon /></div>
    <div className="welcome-copy"><p className="eyebrow">TRADING SIMULATOR</p><h1>PULSE</h1><p className="welcome-tagline">Practice placing orders and track what each trade does to your demo balance.</p></div>
    <div className="welcome-principles"><div><span className="principle-dot sky" /><span>Simulated market quotes</span></div><div><span className="principle-dot green" /><span>$2 fee per lot</span></div><div><LockClosedIcon /><span>Optional order confirmation</span></div></div>
    <button className="primary-button welcome-button" onClick={onStart} type="button">Start with demo <ChevronRightIcon /></button>
    <p className="welcome-footnote">$10,000 virtual balance · No deposit required</p>
  </div>;
}

function MainShell({ onSelectSymbol, onOpenAddSymbol, onOpenTrader, onToast, onOpenUtilitySheet }: { onSelectSymbol: (symbol: string) => void; onOpenAddSymbol: () => void; onOpenTrader: (trader: Trader) => void; onToast: (message: string) => void; onOpenUtilitySheet: (kind: UtilitySheetKind) => void }) {
  const activeTab = usePulseStore((state) => state.activeTab);
  const setActiveTab = usePulseStore((state) => state.setActiveTab);
  return <div className="main-shell">
    {activeTab === "home" ? <HomeScreen onSelectSymbol={onSelectSymbol} onOpenAddSymbol={onOpenAddSymbol} onToast={onToast} onOpenUtilitySheet={onOpenUtilitySheet} /> : null}
    {activeTab === "portfolio" ? <PortfolioScreen onToast={onToast} /> : null}
    {activeTab === "copy" ? <CopyScreen onOpenTrader={onOpenTrader} onToast={onToast} /> : null}
    {activeTab === "academy" ? <AcademyScreen /> : null}
    {activeTab === "profile" ? <ProfileScreen onOpenUtilitySheet={onOpenUtilitySheet} /> : null}
    <BottomNav activeTab={activeTab} onChange={setActiveTab} />
  </div>;
}

function ScreenHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="screen-header"><div>{subtitle ? <p className="screen-kicker">{subtitle}</p> : null}<h1 className="screen-title">{title}</h1></div>{action}</header>;
}

function HomeScreen({ onSelectSymbol, onOpenAddSymbol, onToast, onOpenUtilitySheet }: { onSelectSymbol: (symbol: string) => void; onOpenAddSymbol: () => void; onToast: (message: string) => void; onOpenUtilitySheet: (kind: UtilitySheetKind) => void }) {
  const watchlist = usePulseStore((state) => state.watchlist);
  const [section, setSection] = useState<"watchlist" | "market" | "movers" | "calendar">("watchlist");
  const [sort, setSort] = useState<"alphabetical" | "change" | "volume">("change");
  const rows = sortWatchlist(watchlist.map((symbol) => ({ symbol, favorite: true })), quotes, sort);
  const rowQuotes = rows.map((item) => quotes[item.symbol]).filter(Boolean);
  const { data: homeSummary, isError, refetch } = useQuery({ queryKey: ["portfolio-summary"], queryFn: () => portfolioRepository.getSummary() });
  const prefs = usePreferences();
  const homeEquity = prefs.hideBalances ? "••••••" : homeSummary ? formatMoney(homeSummary.equity) : isError ? "Unavailable" : "Loading…";
  const positive = (homeSummary?.dailyPnl ?? 0) >= 0;
  const mover = [...rowQuotes].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))[0];
  return <MobileScroll className="app-screen"><main className="screen-content">
    <ScreenHeader title="Market watch" subtitle={portfolioDemo ? "Practice session" : "Demo account"} action={<button className="icon-button notification-button" aria-label="Notifications" onClick={() => onOpenUtilitySheet("notifications")} type="button"><BellIcon />{prefs.priceAlerts ? <span className="notification-dot" /> : null}</button>} />
    <section className="balance-section" aria-label="Demo account summary">
      <div className="balance-meta"><span>Demo equity · USD</span><button className="account-switcher" onClick={() => onOpenUtilitySheet("account")} type="button">PULSE-004821 <CaretSortIcon /></button></div>
      <div className="balance-value">{homeEquity}</div>
      <div className={`balance-change ${positive ? "positive" : "negative"}`} role="status">
        {isError ? <button className="text-button" onClick={() => refetch()} type="button">Retry account summary</button>
          : prefs.hideBalances ? <span className="muted">Balances hidden in Preferences</span>
          : homeSummary ? <>{positive ? <ArrowUpIcon /> : <ArrowDownIcon />}<span>{formatSignedMoney(homeSummary.dailyPnl)}</span><span className="muted">{formatSignedPercent(homeSummary.dailyPnlPct)} open P&amp;L</span></>
          : <span className="muted">Loading account summary</span>}
      </div>
    </section>
    <div className="market-status"><span className="live-dot" /> Demo market feed <span className="status-divider" /> Simulated quotes</div>
    <nav className="section-tabs" aria-label="Home sections">{(["watchlist", "market", "movers", "calendar"] as const).map((item) => <button className={section === item ? "active" : ""} key={item} onClick={() => setSection(item)} type="button">{item === "watchlist" ? "Watchlist" : item === "market" ? "Market" : item === "movers" ? "Movers" : "Calendar"}</button>)}</nav>
    {section === "watchlist" ? <section className="watchlist-section" aria-labelledby="watchlist-heading"><div className="section-heading"><div><h2 id="watchlist-heading">Your watchlist</h2><span className="count-label">{rowQuotes.length} symbols</span></div><div className="heading-actions"><button className="text-button" onClick={onOpenAddSymbol} type="button"><PlusIcon /> Add</button><button className="icon-button small" aria-label="Change sort order" onClick={() => setSort(sort === "change" ? "alphabetical" : sort === "alphabetical" ? "volume" : "change")} type="button"><MixIcon /></button></div></div><div className="sort-label">Sorted by {sort === "change" ? "daily change" : sort}</div>{rowQuotes.length ? <div className="market-list">{rowQuotes.map((quote) => <QuoteRow key={quote.symbol} quote={quote} onSelect={() => onSelectSymbol(quote.symbol)} />)}</div> : <EmptyWatchlist onOpenAddSymbol={onOpenAddSymbol} />}</section> : null}
    {section === "market" ? <MarketOverview onSelectSymbol={onSelectSymbol} /> : null}{section === "movers" ? <MoversOverview onSelectSymbol={onSelectSymbol} onToast={onToast} /> : null}{section === "calendar" ? <CalendarOverview /> : null}
    {mover && <button className="insight-strip" type="button" onClick={() => onSelectSymbol(mover.symbol)}>
      <span className="insight-icon"><ActivityLogIcon /></span>
      <span><span className="insight-label">Largest watchlist move</span><span className="insight-copy">{mover.name} · {formatSignedPercent(mover.changePct)}</span></span>
      <ChevronRightIcon />
    </button>}
  </main></MobileScroll>;
}

function QuoteRow({ quote, onSelect }: { quote: Quote; onSelect: () => void }) {
  const positive = quote.changePct >= 0;
  return <button className="quote-row" onClick={onSelect} type="button"><div className="instrument-mark"><span>{quote.symbol.slice(0, 3)}</span><span>{quote.symbol.slice(3)}</span></div><div className="quote-name"><strong>{quote.symbol}</strong><span>{quote.name}</span></div><SparklineCanvas values={sparklineFor(quote.symbol)} positive={positive} /><div className="quote-values"><strong>{formatPrice(quote.last, quote.digits)}</strong><span className={positive ? "positive" : "negative"}>{positive ? "+" : "−"}{Math.abs(quote.changePct).toFixed(2)}% <TrendIcon positive={positive} /></span></div><ChevronRightIcon className="row-chevron" /></button>;
}
function EmptyWatchlist({ onOpenAddSymbol }: { onOpenAddSymbol: () => void }) { return <div className="empty-state"><div className="empty-icon"><MagnifyingGlassIcon /></div><strong>Your watchlist is quiet</strong><p>Add symbols to see prices and momentum in one place.</p><button className="secondary-button" onClick={onOpenAddSymbol} type="button"><PlusIcon /> Add a symbol</button></div>; }

function MarketOverview({ onSelectSymbol }: { onSelectSymbol: (symbol: string) => void }) { return <section className="overview-section"><div className="section-heading"><div><h2>Market snapshot</h2><span className="count-label">Major instruments</span></div></div><div className="category-list"><CategoryRow title="Forex" symbols={["EURUSD", "GBPUSD", "USDJPY"]} onSelectSymbol={onSelectSymbol} /><CategoryRow title="Commodities" symbols={["XAUUSD"]} onSelectSymbol={onSelectSymbol} /><CategoryRow title="Indices" symbols={["US30", "NAS100"]} onSelectSymbol={onSelectSymbol} /></div></section>; }
function CategoryRow({ title, symbols, onSelectSymbol }: { title: string; symbols: string[]; onSelectSymbol: (symbol: string) => void }) { return <div className="category-row"><div className="category-title">{title}</div>{symbols.map((symbol) => <button className="category-symbol" key={symbol} onClick={() => onSelectSymbol(symbol)} type="button"><span>{symbol}</span><span className={quotes[symbol].changePct >= 0 ? "positive" : "negative"}>{formatSignedPercent(quotes[symbol].changePct)}</span></button>)}</div>; }
function MoversOverview({ onSelectSymbol }: { onSelectSymbol: (symbol: string) => void; onToast: (message: string) => void }) {
  const movers = Object.values(quotes).sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  return <section className="overview-section">
    <div className="section-heading"><div><h2>Top movers</h2><span className="count-label">Ranked by absolute change in the demo feed</span></div></div>
    <div className="market-list">{movers.map(quote => <QuoteRow key={quote.symbol} quote={quote} onSelect={() => onSelectSymbol(quote.symbol)} />)}</div>
  </section>;
}
function CalendarOverview() { return <section className="overview-section"><div className="section-heading"><div><h2>Economic calendar</h2><span className="count-label">Sample events · simulated schedule</span></div></div><div className="calendar-list"><CalendarItem time="14:30" region="USD" title="Core PCE Price Index" impact="High" /><CalendarItem time="16:00" region="USD" title="Michigan Consumer Sentiment" impact="Medium" /><CalendarItem time="19:00" region="EUR" title="ECB speech" impact="Low" /></div></section>; }
function CalendarItem({ time, region, title, impact }: { time: string; region: string; title: string; impact: "High" | "Medium" | "Low" }) { return <div className="calendar-item"><span className="calendar-time">{time}</span><span className="calendar-region">{region}</span><div><strong>{title}</strong><span>{impact} impact</span></div><span className={`impact-dot ${impact.toLowerCase()}`} /></div>; }

function SymbolDetailScreen({ symbol, onBack, onTrade, onToast }: { symbol: string; onBack: () => void; onTrade: (side: OrderSide) => void; onToast: (message: string) => void }) {
  const [timeframe, setTimeframe] = useState("15m");
  const quote = quotes[symbol];
  const { data: candles = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ["candles", symbol, timeframe], queryFn: () => marketRepository.getCandles(symbol, timeframe),
  });
  const positive = quote.changePct >= 0;
  return <MobileScroll className="app-screen detail-screen"><main className="screen-content">
    <div className="detail-topbar">
      <button className="icon-button" aria-label="Back to watchlist" onClick={onBack} type="button"><ArrowLeftIcon /></button>
      <div><p className="screen-kicker">{quote.category}</p><h1 className="screen-title detail-title">{quote.symbol}</h1></div>
    </div>
    <section className="symbol-quote">
      <div><p className="symbol-long-name">{quote.name}</p><div className="symbol-price">{formatPrice(quote.last, quote.digits)}</div>
        <div className={positive ? "positive" : "negative"}>{formatSignedPercent(quote.changePct)} demo change</div>
      </div>
      <div className="quote-pair"><div><span>Bid</span><strong>{formatPrice(quote.bid, quote.digits)}</strong></div>
        <div><span>Ask</span><strong>{formatPrice(quote.ask, quote.digits)}</strong></div></div>
    </section>
    <div className="spec-row"><span>Spread <strong>{quote.spread.toFixed(quote.category === "FOREX" ? 1 : 2)}</strong></span>
      <span>Volume <strong>{quote.volume}</strong></span><span>Simulated</span></div>
    <section className="chart-section">
      <div className="chart-toolbar"><div className="timeframes">
        {["1m", "15m", "1D"].map(item => <button className={timeframe === item ? "active" : ""} aria-pressed={timeframe === item} key={item} onClick={() => setTimeframe(item)} type="button">{item}</button>)}
      </div><button className="chart-tool-button" aria-label="Refresh candles" disabled={isFetching} onClick={() => refetch()} type="button"><ReloadIcon /></button></div>
      {isLoading || !candles.length ? <div className="chart-caption" role="status">{isLoading ? "Loading chart…" : "No candles available. Refresh the chart to retry."}</div> : <>
        <CandleChart candles={candles} positive={positive} digits={quote.digits} />
        <div className="chart-caption"><span>Low {formatPrice(Math.min(...candles.map(c => c.low)), quote.digits)}</span><span>High {formatPrice(Math.max(...candles.map(c => c.high)), quote.digits)}</span></div>
      </>}
    </section>
    <section className="detail-info"><div><span>Contract size</span><strong>{quote.contractSize.toLocaleString("en-US")}</strong></div>
      <div><span>Minimum lot</span><strong>{quote.minLot.toFixed(2)}</strong></div><div><span>Commission</span><strong>$2.00 / lot</strong></div>
    </section>
    <div className="trade-actions">
      <button className="trade-button sell" onClick={() => onTrade("SELL")} type="button"><span>Sell</span><strong>{formatPrice(quote.bid, quote.digits)}</strong></button>
      <button className="trade-button buy" onClick={() => onTrade("BUY")} type="button"><span>Buy</span><strong>{formatPrice(quote.ask, quote.digits)}</strong></button>
    </div>
  </main></MobileScroll>;
}

function OrderSheet({ open, symbol, initialSide, onOpenChange, onFilled, onViewPortfolio }: { open: boolean; symbol: string; initialSide: OrderSide; onOpenChange: (open: boolean) => void; onFilled: (confirmation: OrderConfirmation) => void; onViewPortfolio: () => void }) {
  const quote = quotes[symbol] ?? quotes.EURUSD;
  const [status, setStatus] = useState<"editing" | "auth" | "processing" | "filled" | "error">("editing");
  const [localError, setLocalError] = useState<string | undefined>();
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [lastConfirmation, setLastConfirmation] = useState<OrderConfirmation | null>(null);
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<OrderDraft>({ resolver: zodResolver(orderDraftSchema), defaultValues: { symbol, side: initialSide, orderType: "MARKET", quantity: quote.minLot } });
  const side = watch("side") ?? initialSide;
  const orderType = watch("orderType") ?? "MARKET";
  const quantity = watch("quantity") ?? quote.minLot;
  const draft = { symbol, side, orderType, quantity, stopLoss: stopLoss ? Number(stopLoss) : undefined, takeProfit: takeProfit ? Number(takeProfit) : undefined } satisfies OrderDraft;
  const { data: account, isError: accountError } = useQuery({ queryKey: ["portfolio-summary"], queryFn: () => portfolioRepository.getSummary(), enabled: open });
  const preview = calculateOrderPreview(draft, quote, account?.freeMargin ?? 0);
  useEffect(() => { if (open) { reset({ symbol, side: initialSide, orderType: "MARKET", quantity: quote.minLot }); setStopLoss(""); setTakeProfit(""); setStatus("editing"); setLocalError(undefined); setLastConfirmation(null); } }, [open, symbol, initialSide, quote.minLot, reset]);
  const submitOrder = (values: OrderDraft) => { const parsed = orderDraftSchema.safeParse({ ...values, ...draft }); if (!parsed.success) { setLocalError(parsed.error.issues[0]?.message ?? "Check the order details"); return; } trackPulseEvent("order_previewed", { symbol, side, quantity }); setLocalError(undefined); if (getPreferences().deviceConfirmation) { setStatus("auth"); } else { void authenticate(); } };
  const authenticate = async () => { setStatus("processing"); try { const confirmation = await tradingRepository.placeOrder(draft); setLastConfirmation(confirmation); onFilled(confirmation); setStatus("filled"); } catch (error) { setLocalError(error instanceof Error ? error.message : "Order could not be filled"); setStatus("error"); } };
  const filledPending = lastConfirmation?.status === "PENDING";
  const prefs = usePreferences();
  const ready = Boolean(account) && !accountError && preview.isValid;
  return <BottomSheet open={open} onOpenChange={onOpenChange}
    title={status === "filled" ? (filledPending ? "Order placed" : "Order filled") : status === "auth" ? "Confirm order" : "New order"}
    description={`${symbol} · Demo account`} snap={0.84}>
    <div className="order-sheet-content">
      {status === "filled" && lastConfirmation ? <FilledOrder confirmation={lastConfirmation} onClose={onViewPortfolio} />
        : status === "auth" ? <AuthStep onCancel={() => setStatus("editing")} onAuthenticate={authenticate} />
        : status === "processing" ? <ProcessingStep /> : <form onSubmit={handleSubmit(values => { if (ready) submitOrder(values); })}>
        <div className="order-side-toggle">{(["BUY", "SELL"] as const).map(item =>
          <button key={item} aria-pressed={side === item} className={`${item.toLowerCase()}${side === item ? " active" : ""}`} onClick={() => setValue("side", item)} type="button">
            {item === "BUY" ? "Buy" : "Sell"} <span>{formatPrice(item === "BUY" ? quote.ask : quote.bid, quote.digits)}</span>
          </button>)}</div>
        <div className="form-row"><span>Order type</span><div className="order-type-toggle" role="group" aria-label="Order type">
          {(["MARKET", "LIMIT", "STOP"] as OrderType[]).map(item => <button aria-pressed={orderType === item} className={orderType === item ? "active" : ""} key={item} onClick={() => setValue("orderType", item)} type="button">{item === "MARKET" ? "Market" : item === "LIMIT" ? "Limit" : "Stop"}</button>)}
        </div></div>
        <div className="form-row quantity-field">
          <label htmlFor="quantity">Quantity <em>lots</em></label>
          <div className="quantity-control">
            <button aria-label="Decrease quantity" onClick={() => setValue("quantity", Math.max(quote.minLot, Number((quantity - 0.01).toFixed(2))))} type="button">−</button>
            <KeyboardInput id="quantity" type="number" step="0.01" min={quote.minLot} inputMode="decimal" {...register("quantity", { valueAsNumber: true })} />
            <button aria-label="Increase quantity" onClick={() => setValue("quantity", Number((quantity + 0.01).toFixed(2)))} type="button">+</button>
          </div>{errors.quantity && <span className="field-error">{errors.quantity.message}</span>}
        </div>
        <div className="optional-fields">
          <label htmlFor="stop-loss">Stop loss <span>optional</span><KeyboardInput id="stop-loss" placeholder="Optional" inputMode="decimal" value={stopLoss} onChange={event => setStopLoss(event.target.value)} /></label>
          <label htmlFor="take-profit">Take profit <span>optional</span><KeyboardInput id="take-profit" placeholder="Optional" inputMode="decimal" value={takeProfit} onChange={event => setTakeProfit(event.target.value)} /></label>
        </div>
        {account && Number.isFinite(quantity) && <div className="preview-panel">
          <div><span>Required margin</span><strong>{formatMoney(preview.marginRequired)}</strong></div>
          <div><span>Est. fee</span><strong>{formatMoney(preview.estimatedFee)}</strong></div>
          <div><span>Free margin after</span><strong>{prefs.hideBalances ? "••••••" : formatMoney(preview.availableMargin - preview.marginRequired - preview.estimatedFee)}</strong></div>
        </div>}
        {accountError ? <button type="button" className="text-button" onClick={refreshPortfolio}>Margin unavailable. Retry</button>
          : !account ? <p role="status">Loading available margin…</p>
          : (localError || !preview.isValid) && <div className="form-error" role="alert">{localError ?? preview.error}</div>}
        <button className={`primary-button confirm-order ${side.toLowerCase()}`} disabled={!ready} type="submit">{prefs.deviceConfirmation ? "Review" : "Place"} {side === "BUY" ? "buy" : "sell"} order</button>
        <p className="protected-note">{orderType !== "MARKET" ? "Pending demo orders stay open until cancelled." : "This order uses virtual funds."}</p>
      </form>}
    </div>
  </BottomSheet>;
}
function AuthStep({ onCancel, onAuthenticate }: { onCancel: () => void; onAuthenticate: () => void }) {
  return <div className="auth-step"><div className="auth-lock"><LockClosedIcon /></div>
    <h3>Confirm demo order</h3><p>This uses virtual funds. No biometric check is performed.</p>
    <button className="primary-button" onClick={onAuthenticate} type="button">Place demo order</button>
    <button className="text-button centered" onClick={onCancel} type="button">Back to order</button>
  </div>;
}
function ProcessingStep() { return <div className="auth-step"><div className="processing-ring"><ActivityLogIcon /></div><h3>Sending order</h3><p>Checking margin and routing your order to the market.</p><div className="processing-line"><span /></div></div>; }
function FilledOrder({ confirmation, onClose }: { confirmation: { symbol: string; side: OrderSide; quantity: number; filledPrice: number; status?: string }; onClose: () => void }) {
  const pending = confirmation.status === "PENDING";
  return <div className="filled-step"><div className="success-mark"><CheckIcon /></div>
    <h3>{confirmation.side === "BUY" ? "Buy" : "Sell"} order {pending ? "placed" : "filled"}</h3>
    <p>{confirmation.quantity.toFixed(2)} lot {confirmation.symbol}{!pending && <> at <strong>{formatPrice(confirmation.filledPrice, quotes[confirmation.symbol]?.digits ?? 2)}</strong></>}</p>
    <div className="filled-summary"><span>{pending ? "Pending order" : "Position opened"}</span><strong>{pending ? "Cancel in Portfolio history" : "Virtual funds only"}</strong></div>
    <button className="primary-button" onClick={onClose} type="button">View portfolio</button>
  </div>;
}

function AddSymbolSheet({ open, onOpenChange, onToast }: { open: boolean; onOpenChange: (open: boolean) => void; onToast: (message: string) => void }) {
  const keyboard = useKeyboard(); const addToWatchlist = usePulseStore((state) => state.addToWatchlist); const [query, setQuery] = useState(""); const results = useMemo(() => symbolCatalog.filter((item) => !query || `${item.symbol} ${item.name}`.toLowerCase().includes(query.toLowerCase())), [query]); const close = () => { keyboard.hide(); setQuery(""); onOpenChange(false); };
  return <BottomSheet open={open} onOpenChange={onOpenChange} title="Add to watchlist" description="Search the instruments you want to keep close." snap={0.72}><div className="add-symbol-content"><div className="search-field"><MagnifyingGlassIcon /><KeyboardInput aria-label="Search symbols" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search EURUSD, gold, indices..." /></div><div className="search-results">{results.map((item) => <button className="search-result" key={item.symbol} onClick={() => { addToWatchlist(item.symbol); onToast(`${item.symbol} added to watchlist`); close(); }} type="button"><div className="instrument-mark small"><span>{item.symbol.slice(0, 3)}</span><span>{item.symbol.slice(3)}</span></div><div><strong>{item.symbol}</strong><span>{item.name}</span></div><PlusIcon /></button>)}{!results.length ? <div className="empty-search">No instruments found. Try EURUSD or gold.</div> : null}</div></div></BottomSheet>;
}

function PortfolioScreen({ onToast }: { onToast: (message: string) => void }) {
  const positions = usePulseStore(state => state.positions);
  const [section, setSection] = useState<"open" | "history" | "analytics">("open");
  const { hideBalances } = usePreferences();
  const totalPnl = positions.reduce((sum, position) => sum + position.unrealizedPnl, 0);
  const { data: summary, isLoading, isError } = useQuery({ queryKey: ["portfolio-summary"], queryFn: () => portfolioRepository.getSummary() });
  const { data: curve = [], isLoading: curveLoading, isError: curveError } = useQuery({ queryKey: ["equity-curve"], queryFn: () => portfolioRepository.getEquityCurve() });
  const delta = curve.length > 1 ? curve[curve.length - 1] - curve[0] : null;
  const amount = (value: number) => hideBalances ? "••••••" : formatMoney(value);
  return <MobileScroll className="app-screen"><main className="screen-content">
    <ScreenHeader title="Portfolio" subtitle="Demo account" action={<button className="icon-button" aria-label="Refresh portfolio" onClick={() => { refreshPortfolio(); void tradingRepository.getPositions(); }} type="button"><ReloadIcon /></button>} />
    <section className="portfolio-summary" aria-busy={isLoading}>
      {isLoading ? <strong>Loading account…</strong> : isError || !summary ? <button type="button" className="text-button" onClick={refreshPortfolio}>Account unavailable. Retry</button> : <>
        <div><span>Equity</span><strong>{amount(summary.equity)}</strong><em>{hideBalances ? "Hidden" : formatSignedPercent(summary.dailyPnlPct)}</em></div>
        <div><span>Free margin</span><strong>{amount(summary.freeMargin)}</strong><em>{hideBalances ? "Hidden" : summary.marginUsed ? `Margin level ${summary.marginLevel.toFixed(0)}%` : "No margin in use"}</em></div>
      </>}
    </section>
    {!hideBalances && <section className="equity-chart-block">
      <div className="section-heading"><div><h2>Equity curve</h2><span className="count-label">{portfolioDemo ? "This demo session" : "Recorded demo values"}</span></div>
        {delta != null && !curveError && <span className={`chart-total ${delta >= 0 ? "positive" : "negative"}`}>{formatSignedMoney(delta)}</span>}
      </div>
      {curveError ? <button type="button" className="text-button" onClick={refreshPortfolio}>Curve unavailable. Retry</button>
        : delta == null ? <p role="status">{curveLoading ? "Loading chart…" : "The chart needs two equity values."}</p>
        : <><LineChart values={curve} positive={delta >= 0} /><div className="chart-caption"><span>{amount(curve[0])}</span><span>{amount(curve[curve.length - 1])}</span></div></>}
    </section>}
    <nav className="section-tabs portfolio-tabs" aria-label="Portfolio sections">
      {(["open", "history", "analytics"] as const).map(item => <button aria-pressed={section === item} className={section === item ? "active" : ""} key={item} onClick={() => setSection(item)} type="button">
        {item === "open" ? `Open (${positions.length})` : item[0].toUpperCase() + item.slice(1)}
      </button>)}
    </nav>
    {section === "open" && <section className="positions-section">
      <div className="section-heading"><div><h2>Open positions</h2>{!hideBalances && summary && <span className="count-label">Open P&amp;L · {formatSignedMoney(totalPnl)}</span>}</div></div>
      {positions.length ? <div className="position-list">{positions.map(position => <PositionRow key={position.id} position={position} onToast={onToast} />)}</div>
        : <div className="empty-state compact" role="status">{isLoading ? "Loading positions…" : isError ? "Refresh the portfolio to check your positions." : <><strong>No open positions</strong><p>Your next filled order will appear here.</p></>}</div>}
    </section>}
    {section === "history" && <HistorySection />}
    {section === "analytics" && <AnalyticsSection />}
    {!hideBalances && summary && summary.marginUsed > 0 && <div className="risk-note"><span className="risk-bar" /><div><strong>Margin used · {amount(summary.marginUsed)}</strong><p>Equity less used margin gives your free margin.</p></div></div>}
  </main></MobileScroll>;
}
function PositionRow({ position, onToast }: { position: import("./pulse/types").Position; onToast: (message: string) => void }) {
  const [closing, setClosing] = useState(false);
  const { hideBalances } = usePreferences();
  const digits = quotes[position.symbol]?.digits ?? 2;
  const close = async () => {
    if (closing) return;
    setClosing(true);
    try {
      await tradingRepository.closePosition(position.id);
      refreshPortfolio();
      onToast(`${position.symbol} position closed`);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not close position");
    } finally { setClosing(false); }
  };
  return <div className="position-row">
    <div className="position-head"><div><strong>{position.symbol}</strong><span className={position.side === "BUY" ? "positive" : "negative"}>{position.side} · {position.quantity.toFixed(2)} lot</span></div>
      <button className="small-close" disabled={closing} aria-label={`Close ${position.symbol} position`} aria-busy={closing} onClick={close} type="button">{closing ? "Closing…" : "Close"}</button>
    </div>
    <div className="position-values"><span>Open <strong>{formatPrice(position.openPrice, digits)}</strong></span>
      <span>Current <strong>{formatPrice(position.currentPrice, digits)}</strong></span>
      {!hideBalances && <span className={position.unrealizedPnl >= 0 ? "positive" : "negative"}><strong>{formatSignedMoney(position.unrealizedPnl)}</strong></span>}
    </div>
  </div>;
}
function HistorySection() {
  const { data: orders = [], isLoading, isError, refetch } = useQuery({ queryKey: ["orders"], queryFn: () => tradingRepository.getOrders() });
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const cancelPending = async (id: string) => {
    setCancelling(id);
    setError(false);
    try {
      await tradingRepository.cancelOrder(id);
      await refetch();
    } catch { setError(true); }
    finally { setCancelling(null); }
  };
  const pending = orders.filter(order => order.status === "PENDING");
  const done = orders.filter(order => order.status !== "PENDING").slice(0, 10);
  return <section className="positions-section">
    <div className="section-heading"><div><h2>Recent history</h2><span className="count-label">{isLoading ? "Loading…" : isError ? "Unavailable" : `${orders.length} orders`}</span></div>
      <button className="icon-button small" aria-label="Refresh history" onClick={() => refetch()} type="button"><ReloadIcon /></button>
    </div>
    {isError && <p role="alert">Could not load orders. Refresh history to retry.</p>}
    {error && <p role="alert">Cancellation failed. Refresh history and try again.</p>}
    {!isLoading && !isError && !orders.length && <div className="empty-state compact"><strong>No order history yet</strong><p>Place an order to see it here.</p></div>}
    <div className="history-list">{[...pending, ...done].map(order => <div key={order.id}>
      <span className={`history-icon ${order.side === "BUY" ? "positive" : "negative"}`}>{order.side === "BUY" ? <ArrowUpIcon /> : <ArrowDownIcon />}</span>
      <div><strong>{order.symbol} · {order.side} {Number(order.quantity).toFixed(2)} lot</strong><span>{order.orderType} · {order.status}</span></div>
      {order.status === "PENDING" ? <button className="small-close" disabled={Boolean(cancelling)} onClick={() => cancelPending(order.id)} type="button">{cancelling === order.id ? "Cancelling…" : "Cancel"}</button>
        : order.avgFillPrice != null && <strong>{formatPrice(order.avgFillPrice, quotes[order.symbol]?.digits ?? 2)}</strong>}
    </div>)}</div>
  </section>;
}
function AnalyticsSection() {
  const { data: stats, isLoading, isError, refetch } = useQuery({ queryKey: ["portfolio-stats"], queryFn: () => portfolioRepository.getStats() });
  const { hideBalances } = usePreferences();
  if (isLoading) return <section className="analytics-empty" role="status">Loading performance…</section>;
  if (isError || !stats) return <section className="analytics-empty" role="status"><strong>Performance unavailable</strong><button className="secondary-button" type="button" onClick={() => refetch()}>Retry</button></section>;
  if (stats.closedTrades === 0) return <section className="analytics-empty" role="status"><strong>No closed trades yet</strong><p>Close a position to see its impact on performance.</p></section>;
  return <section className="analytics-grid">
    <Metric label="Win rate" value={`${stats.winRate.toFixed(1)}%`} trend={`${stats.closedTrades} closed`} />
    <Metric label="Profit factor" value={stats.profitFactor?.toFixed(2) ?? "N/A"} trend={stats.profitFactor == null ? "No losses yet" : "Gains / losses"} />
    <Metric label="Max drawdown" value={`${stats.maxDrawdown.toFixed(1)}%`} trend="Peak to trough" />
    <Metric label="Avg. win / loss" value={hideBalances ? "••••••" : `${formatMoney(stats.avgWin)} / ${formatMoney(stats.avgLoss)}`} trend={stats.avgLoss > 0 ? `${(stats.avgWin / stats.avgLoss).toFixed(2)}x` : "No losses yet"} />
  </section>;
}
function Metric({ label, value, trend }: { label: string; value: string; trend: string }) { return <div className="metric-cell"><span>{label}</span><strong>{value}</strong><em>{trend}</em></div>; }

function CopyScreen({ onOpenTrader }: { onOpenTrader: (trader: Trader) => void; onToast: (message: string) => void }) {
  const [sort, setSort] = useState<"roi" | "winRate" | "followers">("roi");
  const { data: leaderboard = [], isLoading, isError, refetch } = useQuery({ queryKey: ["leaderboard", sort], queryFn: () => copyTradingRepository.getLeaderboard(sort) });
  const { data: copies = [] } = useQuery({ queryKey: ["subscriptions"], queryFn: copyTradingRepository.subscriptions });
  return <MobileScroll className="app-screen"><main className="screen-content">
    <ScreenHeader title="Pulse Copy" subtitle="Simulated trader profiles" action={<button className="icon-button" aria-label="Refresh leaderboard" onClick={() => refetch()} type="button"><ReloadIcon /></button>} />
    <section className="copy-intro"><div><p className="eyebrow">Demo leaderboard</p><h2>Compare trading styles</h2></div>
      {leaderboard.length > 0 && <span className="copy-score"><strong>{Math.max(...leaderboard.map(trader => trader.pulseScore))}</strong><small>top score</small></span>}
    </section>
    <div className="copy-filters">{(["roi", "winRate", "followers"] as const).map(item =>
      <button className={sort === item ? "active" : ""} aria-pressed={sort === item} key={item} onClick={() => setSort(item)} type="button">{item === "roi" ? "ROI" : item === "winRate" ? "Win rate" : "Followers"}</button>)}</div>
    {isError ? <button type="button" className="secondary-button" onClick={() => refetch()}>Retry leaderboard</button>
      : !leaderboard.length && <p role="status">{isLoading ? "Loading profiles…" : "No traders to compare. Refresh the leaderboard to check again."}</p>}
    <section className="leaderboard">{leaderboard.map((trader, index) =>
      <button className="trader-row" key={trader.id} onClick={() => onOpenTrader(trader)} type="button">
        <span className="rank">{String(index + 1).padStart(2, "0")}</span><span className="trader-avatar">{trader.name.slice(0, 1)}</span>
        <span className="trader-main"><strong>{trader.name}</strong><span>{trader.style}</span></span>
        <span className="trader-stat"><strong className={trader.roi >= 0 ? "positive" : "negative"}>{formatSignedPercent(trader.roi)}</strong><span>{trader.followers.toLocaleString("en-US")} followers</span></span>
        <ChevronRightIcon className="row-chevron" />{copies.some(copy => copy.traderId === trader.id) && <span className="following-badge">Following</span>}
      </button>)}</section>
    <div className="copy-disclaimer"><LockClosedIcon /><p>The demo records your follow settings. It does not copy trades into your account.</p></div>
  </main></MobileScroll>;
}

function CopyDetailsSheet({ open, trader, onOpenChange, onToast }: { open: boolean; trader: Trader | null; onOpenChange: (open: boolean) => void; onToast: (message: string) => void }) {
  const keyboard = useKeyboard();
  const defaults: CopySettings = { mode: "PROPORTIONAL", fixedAmount: 100, maxLoss: 200, maxPositionSize: 0.5 };
  const [settings, setSettings] = useState(defaults);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data: copies, isError, refetch } = useQuery({ queryKey: ["subscriptions"], queryFn: copyTradingRepository.subscriptions, enabled: open });
  useEffect(() => { if (open) { setSettings(defaults); setFailed(false); } }, [open]);
  if (!trader) return null;
  const active = copies?.find(copy => copy.traderId === trader.id);
  const error = active ? undefined : validateCopySettings(settings);
  const save = async () => {
    if (error || saving) return;
    keyboard.hide();
    setFailed(false);
    setSaving(true);
    try {
      if (active) await copyTradingRepository.unfollow(active.id);
      else await copyTradingRepository.followTrader(trader.id, settings);
      await refetch();
      void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      onOpenChange(false);
      onToast(active ? `Stopped following ${trader.name}` : `Following ${trader.name} in this demo`);
    } catch { setFailed(true); }
    finally { setSaving(false); }
  };
  return <BottomSheet open={open} onOpenChange={onOpenChange} title={trader.name} description={`Simulated profile · ${trader.style}`} snap={0.82}>
    <div className="copy-sheet">
      <div className="trader-metrics">
        <Metric label="ROI" value={formatSignedPercent(trader.roi)} trend="Return" />
        <Metric label="Win rate" value={`${trader.winRate.toFixed(1)}%`} trend="Winning trades" />
        <Metric label="Drawdown" value={`${trader.drawdown.toFixed(1)}%`} trend="Peak to trough" />
      </div>
      {isError ? <button type="button" className="secondary-button" onClick={() => refetch()}>Retry follow settings</button>
        : !copies ? <p role="status">Loading settings…</p>
        : <>
          {active ? <div className="copy-settings"><strong>Following in demo</strong>
            <p className="utility-note">{active.mode === "FIXED" ? formatMoney(active.fixedAmount) + " per trade" : "Proportional sizing"} · Max loss {formatMoney(active.maxLoss)} · Max size {active.maxPositionSize} lots</p>
          </div> : <div className="copy-settings">
            <div className="settings-label"><strong>Copy mode</strong></div>
            <div className="order-type-toggle">{(["PROPORTIONAL", "FIXED"] as const).map(mode =>
              <button key={mode} type="button" aria-pressed={settings.mode === mode} className={settings.mode === mode ? "active" : ""} onClick={() => setSettings({ ...settings, mode })}>{mode === "FIXED" ? "Fixed amount" : "Proportional"}</button>)}
            </div>
            <div className="settings-inputs">
              {settings.mode === "FIXED" && <label htmlFor="fixed-amount">Amount <span>USD</span><KeyboardInput id="fixed-amount" type="number" min={25} value={settings.fixedAmount} onChange={event => setSettings({ ...settings, fixedAmount: Number(event.target.value) })} /></label>}
              <label htmlFor="max-loss">Max loss <span>USD</span><KeyboardInput id="max-loss" type="number" value={settings.maxLoss} onChange={event => setSettings({ ...settings, maxLoss: Number(event.target.value) })} /></label>
              <label htmlFor="max-size">Max position <span>lots</span><KeyboardInput id="max-size" type="number" step="0.01" value={settings.maxPositionSize} onChange={event => setSettings({ ...settings, maxPositionSize: Number(event.target.value) })} /></label>
            </div>
          </div>}
          {(error || failed) && <div role="alert" className="form-error">{error ?? "Could not save this change. Try again."}</div>}
          <button className="primary-button" disabled={Boolean(error) || saving} onClick={save} type="button">{saving ? "Saving…" : active ? "Stop following" : `Follow ${trader.name}`}</button>
          <p className="protected-note">No orders are placed by this simulation.</p>
        </>}
    </div>
  </BottomSheet>;
}

function AcademyScreen() {
  const { data: courses = [], isLoading, isError, refetch } = useQuery({ queryKey: ["academy-courses"], queryFn: () => academyRepository.getCourses() });
  const [completing, setCompleting] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const done = courses.reduce((sum, course) => sum + course.completed, 0);
  const total = courses.reduce((sum, course) => sum + course.lessons, 0);
  const percent = total ? Math.round(100 * done / total) : 0;
  const completeNext = async (course: typeof courses[number]) => {
    if (completing || course.completed >= course.lessons) return;
    setCompleting(course.id);
    setFailed(false);
    try {
      await academyRepository.completeLesson(course.id, course.completed);
      await refetch();
    } catch { setFailed(true); }
    finally { setCompleting(null); }
  };
  return <MobileScroll className="app-screen"><main className="screen-content">
    <ScreenHeader title="Pulse Academy" subtitle="Demo lesson tracker" action={<button className="icon-button" aria-label="Refresh courses" onClick={() => refetch()} type="button"><ReloadIcon /></button>} />
    {isLoading ? <p role="status">Loading courses…</p>
      : isError ? <button type="button" className="secondary-button" onClick={() => refetch()}>Courses unavailable. Retry</button>
      : !total ? <p role="status">No lessons yet. Refresh courses to check again.</p>
      : <>
        <section className="academy-hero"><div><p className="eyebrow">Your progress</p><h2>{done} of {total} lessons</h2></div>
          <div className="progress-ring" style={{ background: `conic-gradient(var(--pulse-sky) ${percent}%, var(--pulse-line) 0)` }}>
            <strong>{percent}%</strong><span>complete</span>
          </div>
        </section>
        <p className="utility-note">{done === total ? "All lessons complete." : "Choose a course to mark its next lesson complete."}</p>
        {failed && <p role="alert" className="form-error">Could not save progress. Select the course to retry.</p>}
        <section className="course-list">{courses.map(course => {
          const complete = course.completed >= course.lessons;
          const saving = completing === course.id;
          return <button className="course-row" key={course.id} type="button" disabled={complete || Boolean(completing)} aria-busy={saving} onClick={() => completeNext(course)}>
            <span className="course-icon">{complete ? <CheckIcon /> : <ReaderIcon />}</span>
            <span><strong>{course.title}</strong><span>{course.level} · {course.duration}{saving ? " · Saving…" : ""}</span>
              <span className="course-progress"><span style={{ width: `${complete ? 100 : course.completed * 100 / course.lessons}%` }} /></span>
            </span><span className="course-count">{course.completed}/{course.lessons}{!complete && <ChevronRightIcon />}</span>
          </button>;
        })}</section>
        {portfolioDemo && <p className="utility-note">A page reload resets demo progress.</p>}
      </>}
  </main></MobileScroll>;
}
function ProfileScreen({ onOpenUtilitySheet }: { onOpenUtilitySheet: (kind: UtilitySheetKind) => void }) {
  return <MobileScroll className="app-screen"><main className="screen-content">
    <ScreenHeader title="Profile" subtitle="Your PULSE account" action={<button className="icon-button" aria-label="Preferences" onClick={() => onOpenUtilitySheet("preferences")} type="button"><GearIcon /></button>} />
    <section className="profile-head"><span className="profile-avatar">R</span><div><h2>Raka Pratama</h2><p>Demo profile · Raka</p></div></section>
    <section className="profile-account"><div className="account-account-label"><span>Trading account</span><strong>PULSE-004821</strong></div><div className="profile-account-grid"><div><span>Type</span><strong>Standard</strong></div><div><span>Leverage</span><strong>1:100</strong></div><div><span>Currency</span><strong>USD</strong></div></div></section>
    <section className="profile-menu">
      <ProfileMenuItem icon={<PersonIcon />} label="Personal information" onClick={() => onOpenUtilitySheet("personal")} />
      <ProfileMenuItem icon={<LockClosedIcon />} label="Security and authentication" onClick={() => onOpenUtilitySheet("security")} />
      <ProfileMenuItem icon={<BellIcon />} label="Notifications" onClick={() => onOpenUtilitySheet("notifications")} />
      <ProfileMenuItem icon={<GearIcon />} label="Preferences" onClick={() => onOpenUtilitySheet("preferences")} />
    </section>
    <div className="profile-footer"><span>Pulse v0.1 demo</span><span>Virtual funds only</span></div>
  </main></MobileScroll>;
}
function ProfileMenuItem({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) { return <button className="profile-menu-item" onClick={onClick} type="button"><span>{icon}</span><strong>{label}</strong><ChevronRightIcon /></button>; }
function BottomNav({ activeTab, onChange }: { activeTab: AppTab; onChange: (tab: AppTab) => void }) { const items: { id: AppTab; label: string; icon: ReactNode }[] = [{ id: "home", label: "Home", icon: <HomeIcon /> }, { id: "portfolio", label: "Portfolio", icon: <PieChartIcon /> }, { id: "copy", label: "Pulse Copy", icon: <MixIcon /> }, { id: "academy", label: "Academy", icon: <ReaderIcon /> }, { id: "profile", label: "Profile", icon: <PersonIcon /> }]; return <nav className="bottom-nav" aria-label="Primary navigation">{items.map((item) => <button className={activeTab === item.id ? "active" : ""} key={item.id} onClick={() => onChange(item.id)} type="button"><span>{item.icon}</span><small>{item.label}</small></button>)}</nav>; }

function TrendIcon({ positive }: { positive: boolean }) { return positive ? <ArrowUpIcon /> : <ArrowDownIcon />; }
function sparklineFor(symbol: string) { const seed = symbol.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0); return Array.from({ length: 16 }, (_, index) => 50 + Math.sin(index * 0.7 + seed) * 8 + index * ((seed % 2 ? 1 : -1) * 0.8)); }
function SparklineCanvas({ values, positive }: { values: number[]; positive: boolean }) { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const canvas = ref.current; if (!canvas) return; const context = canvas.getContext("2d"); if (!context) return; const dpr = window.devicePixelRatio || 1; const width = 58; const height = 28; canvas.width = width * dpr; canvas.height = height * dpr; canvas.style.width = `${width}px`; canvas.style.height = `${height}px`; context.setTransform(dpr, 0, 0, dpr, 0, 0); context.clearRect(0, 0, width, height); const min = Math.min(...values); const max = Math.max(...values); context.beginPath(); values.forEach((value, index) => { const x = (index / (values.length - 1)) * width; const y = height - 3 - ((value - min) / Math.max(1, max - min)) * (height - 7); index ? context.lineTo(x, y) : context.moveTo(x, y); }); context.strokeStyle = positive ? "#0c7a5c" : "#c4304a"; context.lineWidth = 1.8; context.lineCap = "round"; context.lineJoin = "round"; context.stroke(); }, [values, positive]); return <canvas className="sparkline" ref={ref} role="img" aria-label={positive ? "Positive price trend" : "Negative price trend"} />; }
function LineChart({ values, positive }: { values: number[]; positive: boolean }) { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const canvas = ref.current; if (!canvas) return; const context = canvas.getContext("2d"); if (!context) return; const dpr = window.devicePixelRatio || 1; const width = 320; const height = 132; canvas.width = width * dpr; canvas.height = height * dpr; canvas.style.width = "100%"; canvas.style.height = `${height}px`; context.setTransform(dpr, 0, 0, dpr, 0, 0); context.clearRect(0, 0, width, height); context.strokeStyle = "rgba(15, 23, 42, .08)"; context.lineWidth = 1; for (let index = 1; index < 4; index += 1) { const y = (height / 4) * index; context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); } const min = Math.min(...values) - 12; const max = Math.max(...values) + 12; context.beginPath(); values.forEach((value, index) => { const x = (index / (values.length - 1)) * width; const y = height - ((value - min) / (max - min)) * (height - 16) - 8; index ? context.lineTo(x, y) : context.moveTo(x, y); }); context.strokeStyle = positive ? "#0c7a5c" : "#c4304a"; context.lineWidth = 2.5; context.lineCap = "round"; context.lineJoin = "round"; context.stroke(); }, [values, positive]); return <canvas className="line-chart" ref={ref} role="img" aria-label="Equity curve chart" />; }
function CandleChart({ candles, positive, digits }: { candles: import("./pulse/types").Candle[]; positive: boolean; digits: number }) { const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const canvas = ref.current; if (!canvas || !candles.length) return; const context = canvas.getContext("2d"); if (!context) return; const dpr = window.devicePixelRatio || 1; const width = 320; const height = 212; canvas.width = width * dpr; canvas.height = height * dpr; canvas.style.width = "100%"; canvas.style.height = `${height}px`; context.setTransform(dpr, 0, 0, dpr, 0, 0); context.clearRect(0, 0, width, height); context.strokeStyle = "rgba(15, 23, 42, .08)"; context.lineWidth = 1; for (let index = 1; index < 5; index += 1) { const y = (height / 5) * index; context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); } const lows = candles.map((candle) => candle.low); const highs = candles.map((candle) => candle.high); const min = Math.min(...lows); const max = Math.max(...highs); const range = Math.max(0.0001, max - min); const y = (value: number) => height - ((value - min) / range) * (height - 18) - 9; const candleWidth = Math.max(4, width / candles.length - 5); candles.forEach((candle, index) => { const x = (index + 0.5) * (width / candles.length); const up = candle.close >= candle.open; const color = up ? "#0c7a5c" : "#c4304a"; context.strokeStyle = color; context.fillStyle = color; context.lineWidth = 1; context.beginPath(); context.moveTo(x, y(candle.high)); context.lineTo(x, y(candle.low)); context.stroke(); const top = y(Math.max(candle.open, candle.close)); const bottom = y(Math.min(candle.open, candle.close)); context.fillRect(x - candleWidth / 2, top, candleWidth, Math.max(2, bottom - top)); }); context.fillStyle = "#5b6b7f"; context.font = "10px 'Roboto', sans-serif"; context.fillText(formatPrice(max, digits), width - 50, 14); context.fillText(formatPrice(min, digits), width - 50, height - 4); }, [candles, digits]); return <canvas className="candle-chart" ref={ref} role="img" aria-label={`${positive ? "Positive" : "Negative"} candlestick chart`} />; }

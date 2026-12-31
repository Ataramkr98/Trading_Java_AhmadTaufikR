import { BellIcon } from "@radix-ui/react-icons";
import { BottomSheet } from "../mobile";
import { formatSignedPercent } from "./logic";
import { quotes } from "./mockData";
import { updatePreferences, usePreferences } from "./preferences";

export type UtilitySheetKind = "notifications" | "account" | "personal" | "security" | "preferences";

const sheetMeta: Record<UtilitySheetKind, { title: string; description: string }> = {
  notifications: { title: "Notifications", description: "Price alerts from the demo feed" },
  account: { title: "Trading account", description: "PULSE-004821, demo account" },
  personal: { title: "Personal information", description: "Read-only demo profile" },
  security: { title: "Security and authentication", description: "How order confirmation works in this demo" },
  preferences: { title: "Preferences", description: "Saved on this device" },
};

export function UtilitySheet({ kind, onOpenChange }: { kind: UtilitySheetKind | null; onOpenChange: (open: boolean) => void }) {
  const meta = kind ? sheetMeta[kind] : { title: "Account", description: "" };
  return (
    <BottomSheet open={kind !== null} onOpenChange={onOpenChange} title={meta.title} description={meta.description} snap={0.62}>
      {kind === "notifications" ? <NotificationsPanel /> : null}
      {kind === "account" ? <AccountPanel /> : null}
      {kind === "personal" ? <PersonalPanel /> : null}
      {kind === "security" ? <SecurityPanel /> : null}
      {kind === "preferences" ? <PreferencesPanel /> : null}
    </BottomSheet>
  );
}

function NotificationsPanel() {
  const prefs = usePreferences();
  const movers = Object.values(quotes)
    .map((quote) => ({ symbol: quote.symbol, name: quote.name, change: quote.changePct }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 3);

  if (!prefs.priceAlerts) {
    return (
      <div className="utility-empty">
        <BellIcon />
        <strong>No notifications</strong>
        <p>Price alerts are off. Turn them on to see the largest movers from the demo feed here.</p>
        <button className="primary-button" type="button" onClick={() => updatePreferences({ priceAlerts: true })}>
          Turn on price alerts
        </button>
      </div>
    );
  }

  return (
    <div className="utility-sheet">
      <p className="utility-note">Largest moves in the demo feed. Quotes are simulated, not live.</p>
      <ul className="utility-list">
        {movers.map((mover) => (
          <li key={mover.symbol}>
            <span>
              <strong>{mover.symbol}</strong>
              <small>{mover.name}</small>
            </span>
            <em className={mover.change >= 0 ? "utility-positive" : "utility-negative"}>{formatSignedPercent(mover.change)}</em>
          </li>
        ))}
      </ul>
      <button className="secondary-button" type="button" onClick={() => updatePreferences({ priceAlerts: false })}>
        Turn off price alerts
      </button>
    </div>
  );
}

function AccountPanel() {
  return (
    <div className="utility-sheet">
      <dl className="utility-rows">
        <div><dt>Account ID</dt><dd>PULSE-004821</dd></div>
        <div><dt>Type</dt><dd>Standard</dd></div>
        <div><dt>Leverage</dt><dd>1:100</dd></div>
        <div><dt>Currency</dt><dd>USD</dd></div>
        <div><dt>Starting balance</dt><dd>$10,000 virtual</dd></div>
      </dl>
      <p className="utility-note">This build has one demo account funded with virtual money. It cannot hold real funds or switch to a live account.</p>
    </div>
  );
}

function PersonalPanel() {
  return (
    <div className="utility-sheet">
      <dl className="utility-rows">
        <div><dt>Name</dt><dd>Raka Pratama</dd></div>
        <div><dt>Email</dt><dd>raka@pulse.id</dd></div>
        <div><dt>Trading account</dt><dd>PULSE-004821</dd></div>
        <div><dt>Verification</dt><dd>Demo verified</dd></div>
      </dl>
      <p className="utility-note">Profile details are read-only in the demo build. Editing is not wired to a backend identity service.</p>
    </div>
  );
}

function SecurityPanel() {
  const prefs = usePreferences();
  return (
    <div className="utility-sheet">
      <dl className="utility-rows">
        <div><dt>Session</dt><dd>Demo, no password</dd></div>
        <div><dt>Order confirmation</dt><dd>{prefs.deviceConfirmation ? "Device check on" : "Skipped"}</dd></div>
        <div><dt>Live trading</dt><dd>Not available</dd></div>
      </dl>
      <ToggleRow
        label="Confirm orders with device check"
        hint="Shows the confirmation step before an order is placed."
        checked={prefs.deviceConfirmation}
        onChange={(next) => updatePreferences({ deviceConfirmation: next })}
      />
      <p className="utility-note">The device check is simulated on-device. No biometric data leaves the browser.</p>
    </div>
  );
}

function PreferencesPanel() {
  const prefs = usePreferences();
  return (
    <div className="utility-sheet">
      <ToggleRow
        label="Reduce motion"
        hint="Turns off sheet and screen animations."
        checked={prefs.reducedMotion}
        onChange={(next) => updatePreferences({ reducedMotion: next })}
      />
      <ToggleRow
        label="Hide balances"
        hint="Masks the account value on the home screen."
        checked={prefs.hideBalances}
        onChange={(next) => updatePreferences({ hideBalances: next })}
      />
      <ToggleRow
        label="Price alerts"
        hint="Shows the largest demo-feed movers in Notifications."
        checked={prefs.priceAlerts}
        onChange={(next) => updatePreferences({ priceAlerts: next })}
      />
      <p className="utility-note">Preferences are stored in this browser only.</p>
    </div>
  );
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button className="pref-row" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} type="button">
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <span className={checked ? "switch on" : "switch"} aria-hidden="true"><span /></span>
    </button>
  );
}

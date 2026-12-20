import "./shop.css";
import type { ReactNode } from "react";
import MicButton from "./MicButton";
import type { ParsedSale } from "@/lib/parse";

export type Shop = { id: string; name: string };
export type Balance = { customer_id: string; name: string; balance: number };

export type ShopViewProps = {
  ready: boolean;
  shop: Shop | null;
  shopName: string;
  onShopName: (value: string) => void;
  onCreateShop: () => void;

  lang: string;
  onLang: (code: string) => void;
  speakOn: boolean;
  onToggleSpeak: () => void;
  listening: boolean;
  onToggleMic: () => void;
  transcript: string;
  error: string;

  sale: ParsedSale | null;
  saved: boolean;
  saving: boolean;
  aiBusy: boolean;
  aiFilled: string[];
  aiWarnings: string[];
  aiFailed: boolean;
  onSave: () => void;
  onReset: () => void;
  receiptLink: string;

  balances: Balance[];
  payInputs: Record<string, string>;
  onPayInput: (customerId: string, value: string) => void;
  onReceive: (customerId: string) => void;
  reminderLink: (b: Balance) => string;
  onSignOut: () => void;
};

const LANGS = [
  { code: "hi-IN", label: "हिन्दी" },
  { code: "mr-IN", label: "मराठी" },
  { code: "en-IN", label: "English" },
];

// A sentence the owner can copy, in the language that is selected.
const EXAMPLES: Record<string, string> = {
  "hi-IN": "Ramesh ko do kilo cheeni, total do sau bees, udhaar",
  "mr-IN": "Anita tai la dedh kilo sakhar, saath rupaye, udhaar",
  "en-IN": "Sold two kilo rice to Mahesh for 120 rupees, paid in cash",
};

// "1 l" looks like "1I" on screen, so spell the litre out.
const UNIT_LABEL: Record<string, string> = { l: "litre" };
const unitLabel = (u: string) => UNIT_LABEL[u] ?? u;

const money = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

function IconSpeaker({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" />
      {on ? (
        <path
          d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

function IconCheck() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconChat() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5a8.5 8.5 0 0 0-7.3 12.9L3.5 20.5l4.2-1.1A8.5 8.5 0 1 0 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSpark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2Z" fill="currentColor" />
    </svg>
  );
}

function Topbar({ shop, onSignOut }: { shop: Shop | null; onSignOut: () => void }) {
  return (
    <header className="sk-topbar">
      <div>
        <h1 className="sk-brand">Swarlekha</h1>
        <p className="sk-tagline">Bolo, hisaab ho jayega.</p>
      </div>
      {shop && (
        <div className="sk-topright">
          <span className="sk-shopname">{shop.name}</span>
          <button type="button" className="sk-link" onClick={onSignOut}>
            Log out
          </button>
        </div>
      )}
    </header>
  );
}

export default function ShopView(p: ShopViewProps) {
  if (!p.ready) {
    return (
      <main className="sk-cover">
        <p className="sk-status" role="status">
          Loading...
        </p>
      </main>
    );
  }

  if (!p.shop) {
    return (
      <main className="sk-cover">
        <div className="sk-app">
          <Topbar shop={null} onSignOut={p.onSignOut} />
          <section className="sk-page sk-setup" aria-label="Set up your shop">
            <h2 className="sk-title">Name your shop</h2>
            <p className="sk-sub">It is printed on every receipt you send.</p>
            <input
              className="sk-input sk-input-lg"
              value={p.shopName}
              onChange={(e) => p.onShopName(e.target.value)}
              placeholder="Shop name, e.g. Sharma Kirana"
              aria-label="Shop name"
            />
            {p.error && (
              <p className="sk-note is-error" role="alert">
                {p.error}
              </p>
            )}
            <button type="button" className="sk-btn sk-btn-primary" onClick={p.onCreateShop}>
              Save shop
            </button>
          </section>
        </div>
      </main>
    );
  }

  const { sale } = p;
  const aiTag = (field: string): ReactNode =>
    p.aiFilled.includes(field) ? (
      <span className="sk-ai">
        <IconSpark /> AI
      </span>
    ) : null;

  const settled = !p.aiBusy && sale && sale.missing.length === 0;
  const engine =
    settled && p.aiFilled.length > 0
      ? { kind: "is-ai", text: "AI helped" }
      : settled && !p.aiFailed
        ? { kind: "is-fast", text: "Understood instantly" }
        : null;

  const sorted = [...p.balances].sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  const owing = sorted.filter((b) => b.balance > 0);
  const outstanding = owing.reduce((sum, b) => sum + b.balance, 0);

  return (
    <main className="sk-cover">
      <div className="sk-app">
        <Topbar shop={p.shop} onSignOut={p.onSignOut} />

        <div className="sk-left">
          <section className="sk-stage" aria-label="Speak a sale">
            <div className="sk-controls">
              <div className="sk-seg" role="radiogroup" aria-label="Language">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    role="radio"
                    aria-checked={p.lang === l.code}
                    className="sk-seg-btn"
                    onClick={() => p.onLang(l.code)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="sk-icon-btn"
                aria-pressed={p.speakOn}
                aria-label="Read the bill aloud"
                onClick={p.onToggleSpeak}
              >
                <IconSpeaker on={p.speakOn} />
              </button>
            </div>

            <MicButton listening={p.listening} onClick={p.onToggleMic} />

            <p
              className={`sk-status${p.error && !p.listening ? " is-error" : ""}`}
              role="status"
              aria-live="polite"
            >
              {p.listening ? "Listening..." : p.error || "Tap and speak the sale"}
            </p>

            {p.transcript && <p className="sk-slip">“{p.transcript}”</p>}
          </section>

          <section className="sk-page" aria-label="Current bill">
            <div className="sk-page-head">
              <h2 className="sk-title">Current bill</h2>
              {engine && <span className={`sk-engine ${engine.kind}`}>{engine.text}</span>}
            </div>

            {!sale ? (
              <div className="sk-empty">
                <p>Your next sale appears here.</p>
                <p className="sk-hint">Try saying</p>
                <p className="sk-example">“{EXAMPLES[p.lang] ?? EXAMPLES["hi-IN"]}”</p>
              </div>
            ) : (
              <div>
                <div className="sk-row">
                  <span className="sk-label">Customer</span>
                  <span className="sk-value">
                    {sale.customer ? (
                      <>
                        {sale.customer}
                        {aiTag("customer")}
                      </>
                    ) : (
                      <span className="sk-missing">say the name</span>
                    )}
                  </span>
                </div>

                {sale.items.length === 0 ? (
                  <div className="sk-row">
                    <span className="sk-label">Items</span>
                    <span className="sk-faint">None mentioned (that is okay)</span>
                  </div>
                ) : (
                  sale.items.map((it, i) => (
                    <div className="sk-row" key={i}>
                      <span className="sk-item">
                        {it.name}
                        {!it.known && <span className="sk-new">new item</span>}
                      </span>
                      <span className="sk-value">
                        {it.qty} {unitLabel(it.unit)}
                      </span>
                    </div>
                  ))
                )}

                <div className="sk-row sk-row-total">
                  <span className="sk-label">Total</span>
                  <span className="sk-amount">
                    {sale.total !== null ? (
                      <>
                        ₹{money(sale.total)}
                        {aiTag("total")}
                      </>
                    ) : (
                      <span className="sk-missing">say the amount</span>
                    )}
                  </span>
                </div>

                <div className="sk-row sk-row-pay">
                  <span className="sk-label">Payment</span>
                  {sale.payment === "unknown" ? (
                    <span className="sk-missing">say udhaar or cash</span>
                  ) : (
                    <span>
                      <span key={sale.payment} className={`sk-stamp is-${sale.payment}`}>
                        {sale.payment === "credit" ? "Udhaar" : "Paid"}
                      </span>
                      {sale.payment === "credit" && <span className="sk-sr"> (credit)</span>}
                      {aiTag("payment")}
                    </span>
                  )}
                </div>

                {p.aiBusy && (
                  <div role="status">
                    <div className="sk-shimmer" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <p className="sk-note is-ai">AI is checking the missing details...</p>
                  </div>
                )}

                {p.aiFailed && (
                  <p className="sk-note is-muted">
                    AI helper could not be reached, so only the basic parser was used.
                  </p>
                )}

                {p.aiFilled.length > 0 && (
                  <p className="sk-note is-ai">
                    AI filled in: {p.aiFilled.join(", ")}. Please check before saving.
                  </p>
                )}

                {p.aiWarnings.length > 0 && (
                  <div className="sk-note">
                    <ul>
                      {p.aiWarnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {!p.aiBusy && sale.missing.length > 0 && (
                  <p className="sk-note">Still needed: {sale.missing.join(", ")}. Say the sale again.</p>
                )}

                {p.saved ? (
                  <>
                    <div className="sk-saved" role="status">
                      <span className="sk-stamp sk-stamp-big is-paid">Saved</span>
                    </div>
                    <div className="sk-actions sk-actions-stack">
                      <a className="sk-btn sk-btn-wa" href={p.receiptLink} target="_blank" rel="noreferrer">
                        <IconChat /> Send receipt on WhatsApp
                      </a>
                      <button type="button" className="sk-btn sk-btn-ghost" onClick={p.onReset}>
                        New sale
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="sk-actions">
                    <button
                      type="button"
                      className="sk-btn sk-btn-primary"
                      disabled={sale.missing.length > 0 || p.saving || p.aiBusy}
                      onClick={p.onSave}
                    >
                      <IconCheck /> {p.saving ? "Saving..." : "Haan, sahi hai"}
                    </button>
                    <button type="button" className="sk-btn sk-btn-ghost" onClick={p.onReset}>
                      Nahi
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="sk-right">
          <section className="sk-page" aria-label="Udhaar khata">
            <div className="sk-page-head">
              <h2 className="sk-title">Udhaar khata</h2>
            </div>

            {sorted.length === 0 ? (
              <div className="sk-empty">
                <p>No customers yet.</p>
                <p className="sk-hint">Save your first sale and the customer shows up here.</p>
              </div>
            ) : (
              <>
                <div className="sk-owed">
                  <span className="sk-owed-amount">₹{money(outstanding)}</span>
                  <span className="sk-owed-text">
                    baaki from {owing.length} {owing.length === 1 ? "customer" : "customers"}
                  </span>
                </div>
                <ul className="sk-list">
                  {sorted.map((b) => (
                    <li className="sk-cust" key={b.customer_id}>
                      <div className="sk-cust-head">
                        <span className="sk-avatar" aria-hidden="true">
                          {b.name.trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="sk-cust-name">{b.name}</span>
                        <span className={`sk-cust-bal${b.balance > 0 ? "" : " is-zero"}`}>₹{money(b.balance)}</span>
                      </div>
                      {b.balance > 0 ? (
                        <div className="sk-cust-actions">
                          <form
                            className="sk-receive"
                            onSubmit={(e) => {
                              e.preventDefault();
                              p.onReceive(b.customer_id);
                            }}
                          >
                            <input
                              className="sk-input"
                              type="number"
                              inputMode="numeric"
                              min="1"
                              value={p.payInputs[b.customer_id] ?? ""}
                              onChange={(e) => p.onPayInput(b.customer_id, e.target.value)}
                              placeholder="₹ received"
                              aria-label={`Amount received from ${b.name}`}
                            />
                            <button type="submit" className="sk-btn sk-btn-small">
                              Received
                            </button>
                          </form>
                          <a className="sk-remind" href={p.reminderLink(b)} target="_blank" rel="noreferrer">
                            <IconChat /> Remind
                          </a>
                        </div>
                      ) : (
                        <p className="sk-settled">Settled</p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
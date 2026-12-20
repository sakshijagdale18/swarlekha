"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ShopView, { type Balance, type Shop } from "./ShopView";
import { parseSale, type ParsedSale } from "@/lib/parse";
import { askAi, mergeSale, needsAi } from "@/lib/hybrid";
import { createClient } from "@/lib/supabase";

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

// Turns a database error into something a person can act on.
function friendlyError(err: { code?: string; message: string }) {
  if (err.code === "42501" || /permission denied/i.test(err.message)) {
    return "Database access is not set up. Run supabase/fix_grants.sql in the Supabase SQL Editor.";
  }
  if (/row-level security/i.test(err.message)) {
    return "Please log in again. The database could not confirm this is your shop.";
  }
  return err.message;
}

function speak(text: string, lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  window.speechSynthesis.speak(u);
}

function confirmText(sale: ParsedSale, lang: string) {
  if (sale.missing.length > 0) {
    if (lang === "en-IN") return `I still need: ${sale.missing.join(", ")}. Please say it again.`;
    if (lang === "mr-IN") return "काही माहिती राहिली आहे. कृपया पुन्हा सांगा.";
    return "कुछ जानकारी रह गई है। कृपया फिर से बोलिए।";
  }
  // Items are optional: only read them out when some were heard.
  const itemList = sale.items.map((i) => `${i.name} ${i.qty} ${i.unit}`).join(", ");
  const items = itemList ? `${itemList}, ` : "";
  const credit = sale.payment === "credit";
  if (lang === "en-IN") {
    return `${sale.customer}, ${items}total ${sale.total} rupees, ${credit ? "on credit" : "paid"}. Is that correct?`;
  }
  if (lang === "mr-IN") {
    return `${sale.customer}, ${items}एकूण ${sale.total} रुपये, ${credit ? "उधार" : "रोख"}. बरोबर आहे का?`;
  }
  return `${sale.customer}, ${items}कुल ${sale.total} रुपये, ${credit ? "उधार" : "नकद"}. क्या यह सही है?`;
}

function receiptText(shopName: string, sale: ParsedSale) {
  return [
    `*${shopName}*`,
    `Customer: ${sale.customer}`,
    ...sale.items.map((i) => `- ${i.name} ${i.qty} ${i.unit}`),
    `Total: ₹${sale.total}`,
    `Payment: ${sale.payment === "credit" ? "Udhaar (credit)" : "Paid"}`,
    "Thank you!",
  ].join("\n");
}

function reminderText(shopName: string, name: string, balance: number) {
  return `Namaste ${name} ji, aapke ₹${balance} baaki hain. Suvidha se bhej dijiye. Dhanyavaad. - ${shopName}`;
}

function whatsappLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export default function ShopClient() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [shopName, setShopName] = useState("");
  const [balances, setBalances] = useState<Balance[]>([]);
  const [payInputs, setPayInputs] = useState<Record<string, string>>({});

  const [lang, setLang] = useState("hi-IN");
  const [speakOn, setSpeakOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [sale, setSale] = useState<ParsedSale | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // AI helper state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFilled, setAiFilled] = useState<string[]>([]);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [aiFailed, setAiFailed] = useState(false); // AI was needed but could not be reached
  const runId = useRef(0); // lets us ignore an old AI answer if the owner has moved on

  const recRef = useRef<Rec | null>(null);
  const lastText = useRef("");

  const loadBalances = useCallback(
    async (shopId: string) => {
      const { data, error: err } = await supabase
        .from("customer_balances")
        .select("customer_id,name,balance")
        .eq("shop_id", shopId)
        .order("name");
      if (err) {
        setError(friendlyError(err));
        return;
      }
      setBalances((data ?? []).map((b) => ({ ...b, balance: Number(b.balance) })));
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;
      if (!auth.user) {
        router.replace("/login");
        return;
      }
      setUserId(auth.user.id);
      const { data: shopRow, error: sErr } = await supabase
        .from("shops")
        .select("id,name")
        .eq("owner_id", auth.user.id)
        .maybeSingle();
      if (!active) return;
      if (sErr) setError(friendlyError(sErr));
      if (shopRow) {
        setShop(shopRow);
        await loadBalances(shopRow.id);
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [supabase, router, loadBalances]);

  async function createShop() {
    const name = shopName.trim();
    if (!name || !userId) return;
    setError("");
    const { data, error: err } = await supabase
      .from("shops")
      .insert({ owner_id: userId, name, language: lang })
      .select("id,name")
      .single();
    if (err) setError(friendlyError(err));
    else setShop(data);
  }

  // Step 1: the free rule-based parser answers instantly.
  // Step 2: only if customer, total or payment is still missing, ask the AI service.
  // Step 3: the owner always confirms before anything is saved.
  async function handleTranscript(text: string, language: string, speakIt: boolean) {
    const myRun = ++runId.current;
    const rules = parseSale(text);
    setSale(rules);
    setAiFilled([]);
    setAiWarnings([]);
    setAiFailed(false);

    let finalSale = rules;
    if (needsAi(rules)) {
      setAiBusy(true);
      // The server route only answers logged-in owners, so send our login token with the request.
      const { data: sessionData } = await supabase.auth.getSession();
      const ai = await askAi(text, language, sessionData.session?.access_token ?? null);
      if (myRun !== runId.current) return; // owner already started something new
      setAiBusy(false);
      if (ai) {
        const merged = mergeSale(rules, ai);
        finalSale = merged.sale;
        setSale(merged.sale);
        setAiFilled(merged.aiFilled);
        setAiWarnings(merged.warnings);
      } else {
        setAiFailed(true);
      }
    }
    if (speakIt) speak(confirmText(finalSale, language), language);
  }

  function start() {
    const w = window as unknown as {
      SpeechRecognition?: new () => Rec;
      webkitSpeechRecognition?: new () => Rec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("This browser can't listen. Please use Chrome.");
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ");
      lastText.current = text;
      setTranscript(text);
    };
    rec.onerror = (e) => setError(`Could not listen (${e.error}). Try again.`);
    rec.onend = () => {
      setListening(false);
      if (lastText.current.trim()) {
        void handleTranscript(lastText.current, lang, speakOn);
      } else {
        setError("Awaaz saaf nahi aayi, phir boliye.");
      }
    };

    runId.current++; // cancels any AI answer still on its way
    lastText.current = "";
    setTranscript("");
    setSale(null);
    setSaved(false);
    setError("");
    setAiBusy(false);
    setAiFilled([]);
    setAiWarnings([]);
    setAiFailed(false);
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  function toggle() {
    if (listening) recRef.current?.stop();
    else start();
  }

  function reset() {
    runId.current++;
    setSale(null);
    setTranscript("");
    setSaved(false);
    setError("");
    setAiBusy(false);
    setAiFilled([]);
    setAiWarnings([]);
    setAiFailed(false);
  }

  async function saveSale() {
    if (!shop || !sale || !sale.customer || sale.total === null) return;
    if (sale.payment === "unknown") return;
    setSaving(true);
    setError("");

    // 1. find the customer, or create them
    const { data: customer, error: cErr } = await supabase
      .from("customers")
      .upsert({ shop_id: shop.id, name: sale.customer }, { onConflict: "shop_id,name" })
      .select("id")
      .single();
    if (cErr || !customer) {
      setError(cErr ? friendlyError(cErr) : "Could not save the customer.");
      setSaving(false);
      return;
    }

    // 2. save the sale
    const { error: eErr } = await supabase.from("entries").insert({
      shop_id: shop.id,
      customer_id: customer.id,
      items: sale.items,
      total: sale.total,
      payment: sale.payment,
      transcript,
    });
    if (eErr) {
      setError(friendlyError(eErr));
      setSaving(false);
      return;
    }

    setSaved(true);
    setSaving(false);
    await loadBalances(shop.id);
  }

  async function receivePayment(customerId: string) {
    const amount = Number(payInputs[customerId]);
    if (!shop || !Number.isFinite(amount) || amount <= 0) return;
    const { error: pErr } = await supabase
      .from("payments")
      .insert({ shop_id: shop.id, customer_id: customerId, amount });
    if (pErr) {
      setError(friendlyError(pErr));
      return;
    }
    setPayInputs((p) => ({ ...p, [customerId]: "" }));
    await loadBalances(shop.id);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <ShopView
      ready={ready}
      shop={shop}
      shopName={shopName}
      onShopName={setShopName}
      onCreateShop={createShop}
      lang={lang}
      onLang={setLang}
      speakOn={speakOn}
      onToggleSpeak={() => setSpeakOn((v) => !v)}
      listening={listening}
      onToggleMic={toggle}
      transcript={transcript}
      error={error}
      sale={sale}
      saved={saved}
      saving={saving}
      aiBusy={aiBusy}
      aiFilled={aiFilled}
      aiWarnings={aiWarnings}
      aiFailed={aiFailed}
      onSave={saveSale}
      onReset={reset}
      receiptLink={shop && sale ? whatsappLink(receiptText(shop.name, sale)) : ""}
      balances={balances}
      payInputs={payInputs}
      onPayInput={(id, value) => setPayInputs((p) => ({ ...p, [id]: value }))}
      onReceive={receivePayment}
      reminderLink={(b) => (shop ? whatsappLink(reminderText(shop.name, b.name, b.balance)) : "")}
      onSignOut={signOut}
    />
  );
}
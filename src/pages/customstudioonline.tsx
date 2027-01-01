import { useEffect, useRef, useState } from "react";
import { Upload, Sparkles, CreditCard, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { PolicyLinks } from "./policies";

// Where orders get sent (your Apps Script Web app URL). Make sure this matches your current deployment.
const ENDPOINT = "https://script.google.com/macros/s/AKfycbxsp-sJhDma7lYZr9Umdr4rmPQv-CYcE7YMSlYPlttbgl-RK5AJQZC-byWTgk3Kkjs4VA/exec";

// PRICING: change a number here and the buttons, banner, total and order rows all follow.
const CARD_PRICE = 12; // 1/2 art and full art
const SLAB_PRICE = 25; // custom slab (holo is still +$2, so $27 with holo)
const ADDON_PRICE = 2; // holo layer / magnetic holder, each
const CARD_DUPLICATE_PRICE = 8; // extra copy of a card
const SLAB_DUPLICATE_PRICE = 12; // extra copy of a slab: buy one, get one half off (holo is still +$2)
const STICKER_SHEET_PRICE = 10; // sticker sheet ordered by itself
const EXTRA_STICKER_SHEET_PRICE = 10; // each additional sticker sheet
const MAX_STICKER_SHEETS = 100; // most sticker sheets one order can have
const BUNDLE_PRICE = 15; // card + sticker sheet together
const STICKER_ADDON_PRICE = BUNDLE_PRICE - CARD_PRICE; // what the first sticker sheet adds to a card order (bundle)
const BUNDLE_SAVINGS = CARD_PRICE + STICKER_SHEET_PRICE - BUNDLE_PRICE;
// ONLINE ORDERS: flat shipping added to every order (change the number to change it everywhere)
const SHIPPING_PRICE = 5;

// CHRISTMAS CUTOFF: last day for Christmas orders (ships ground).
// The line on the Ship it tile hides itself once the cutoff passes (end of the day, Arizona time).
const CHRISTMAS_CUTOFF_LABEL = "Friday, Dec 18";
const CHRISTMAS_CUTOFF_ENDS = new Date("2026-12-19T00:00:00-07:00");
const showChristmasCutoff = () => Date.now() < CHRISTMAS_CUTOFF_ENDS.getTime();

// SHIPPING: continental US only (these can't be shipped to)
const NO_SHIP_STATES = ["AK", "HI", "PR", "GU", "VI", "AS", "MP", "AA", "AE", "AP"];

// PICKUP: update these when the next show changes
const PICKUP_SHOW = "Scottsdale TCG Day Out";
const PICKUP_DETAILS = "Sat & Sun, Jan 2-3 · DoubleTree Resort, 5401 N Scottsdale Rd, Scottsdale, AZ 85250";

const GRADES = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]; // grade choices for custom slabs

const HOLO_PATTERNS = ["Hearts", "Stars", "Rainbow", "Prism"]; // choices once Add Holo is checked

// Name of the current special, shown on bundles and deals (e.g. "Christmas Special"). Leave it empty when no special is running.
const CREDIT = "";

// Sticker sheet promo (50% off). Set SHOW_STICKER_PROMO to false when it ends and the label and crossed-out price disappear everywhere.
const SHOW_STICKER_PROMO = false;
const STICKER_PROMO_TEXT = CREDIT ? `50% off · ${CREDIT}` : "50% off";

// Crossed-out regular price shown before the sale price on sticker sheets. Hidden when the promo is off.
const REGULAR_STICKER_PRICE = 10;
function WasPrice() {
  if (!SHOW_STICKER_PROMO) return null;
  return (
    <>
      <s className="text-red-400 mr-1.5">
        <span className="sr-only">Regular price </span>${REGULAR_STICKER_PRICE}
      </s>
      <span className="sr-only">Sale price </span>
    </>
  );
}

// Icon: a single card
function CardIcon() {
  return (
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="1" y="1" width="22" height="30" rx="3" />
      <rect x="3.5" y="3.5" width="17" height="4" rx="1" fill="currentColor" fillOpacity="0.15" />
      <rect x="3.5" y="9" width="17" height="12" rx="1" fill="currentColor" fillOpacity="0.08" />
      <line x1="3.5" y1="23" x2="15" y2="23" />
      <line x1="3.5" y1="26" x2="12" y2="26" />
    </svg>
  );
}

// Icon: a sticker sheet with 9 stickers (3 rows of 3)
function StickerSheetIcon() {
  return (
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="1" y="1" width="22" height="30" rx="3" />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={3 + col * 6.4}
            y={3.5 + row * 8.8}
            width="5.2"
            height="7.4"
            rx="0.8"
            fill="currentColor"
            fillOpacity="0.25"
          />
        ))
      )}
    </svg>
  );
}

// Icon: a card in a slab
function SlabIcon() {
  return (
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="1" y="1" width="22" height="30" rx="2.5" />
      <rect x="3" y="3" width="18" height="5" rx="1" fill="currentColor" fillOpacity="0.2" />
      <rect x="5" y="11" width="14" height="18" rx="1.5" fill="currentColor" fillOpacity="0.1" />
    </svg>
  );
}

// Where a customer's half-finished order is kept on their own phone (so opening the camera can't wipe it)
const SAVE_KEY = "itf-custom-studio-online-v2";
const CONTENT_OK_NOTE = "OK TO POST (photo + item)";

// "Slab + Holo (Stars) + Magnetic Holder": used on the sheet and in the live preview
const describeFinish = (slab: boolean, holo: boolean, holder: boolean, pattern = "", grade = "") =>
  [slab ? (grade ? `Slab Grade ${grade}` : "Slab") : "Card", holo ? (pattern ? `Holo (${pattern})` : "Holo") : "", holder && !slab ? "Magnetic Holder" : ""]
    .filter(Boolean)
    .join(" + ");

export default function CustomCardOnline() {
  useEffect(() => {
    document.title = "In The Fold TCG - Custom Studio Online";
  }, []);

  // What they're ordering: a custom slab, a custom card, or a sticker sheet by itself
  const [orderType, setOrderType] = useState<"slab" | "card" | "sticker">("slab");

  // Primary Card State
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [street, setStreet] = useState("");
  const [apt, setApt] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [zip, setZip] = useState("");
  const [notes, setNotes] = useState("");
  const [grade, setGrade] = useState("10"); // slab grade 1-10
  const [dupGrade, setDupGrade] = useState("10");
  const [shipError, setShipError] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"ship" | "pickup">("pickup");
  const [cardType, setCardType] = useState<"basic" | "fullart">("fullart");
  const [pokemonType, setPokemonType] = useState("Fire");
  const [cardName, setCardName] = useState("");
  const [attackName, setAttackName] = useState("");
  const [hp, setHp] = useState(""); // HP on the card: numbers only, up to 4 digits
  const [photo, setPhoto] = useState<File | null>(null);
  const [contentOk, setContentOk] = useState(false); // optional: may we post their photo / item?
  const [hasHolo, setHasHolo] = useState(false);
  const [hasHolder, setHasHolder] = useState(false);
  const [holoPattern, setHoloPattern] = useState(""); // Hearts, Stars, Rainbow or Prism once holo is on

  // Duplicate card State (card orders only)
  const [hasDuplicate, setHasDuplicate] = useState(false);
  const [dupHolo, setDupHolo] = useState(false);
  const [dupHolder, setDupHolder] = useState(false);
  const [dupHoloPattern, setDupHoloPattern] = useState("");
  const [dupIsSlab, setDupIsSlab] = useState(false); // duplicate slab choice (only offered when the primary is a slab)

  // Bundle (card orders): tapping the bundle banner adds one sticker sheet automatically
  const [bundle, setBundle] = useState(false);

  // ADDITIONAL sticker sheets from the dropdown. On a card order they come after the bundle's sheet; on a sticker order, after the sheet being ordered.
  const [stickerQty, setStickerQty] = useState(0);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState(""); // shows the Retry screen when the signal drops
  const [submittedOrder, setSubmittedOrder] = useState<Record<string, any> | null>(null);
  const [photoMissing, setPhotoMissing] = useState(false);
  const [restored, setRestored] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const receivedRef = useRef<HTMLHeadingElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const pendingOrderId = useRef(""); // same order number if they have to retry

  // Bring back a half-finished order (opening the camera can reload the page on some phones)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.orderType === "slab" || d.orderType === "card" || d.orderType === "sticker") setOrderType(d.orderType);
        if (d.cardType === "basic" || d.cardType === "fullart") setCardType(d.cardType);
        setCustomerName(d.customerName || "");
        setCustomerPhone(d.customerPhone || "");
        setCustomerEmail(d.customerEmail || "");
        setStreet(d.street || "");
        setApt(d.apt || "");
        setCity(d.city || "");
        setStateRegion(d.stateRegion || "");
        setZip(d.zip || "");
        setNotes(d.notes || "");
        if (GRADES.map(String).includes(String(d.grade))) setGrade(String(d.grade));
        if (GRADES.map(String).includes(String(d.dupGrade))) setDupGrade(String(d.dupGrade));
        if (d.deliveryMethod === "pickup" || d.deliveryMethod === "ship") setDeliveryMethod(d.deliveryMethod);
        setPokemonType(d.pokemonType || "Fire");
        setCardName(d.cardName || "");
        setAttackName(d.attackName || "");
        setHp(d.hp || "");
        setContentOk(d.contentOk === true);
        setHasHolo(!!d.hasHolo);
        setHoloPattern(d.holoPattern || "");
        setHasHolder(!!d.hasHolder);
        setHasDuplicate(!!d.hasDuplicate);
        setDupHolo(!!d.dupHolo);
        setDupHoloPattern(d.dupHoloPattern || "");
        setDupHolder(!!d.dupHolder);
        setDupIsSlab(!!d.dupIsSlab);
        setBundle(!!d.bundle);
        setStickerQty(Number(d.stickerQty) || 0);
      }
    } catch {}
    setRestored(true);
  }, []);

  // Keep saving as they type (the photo itself can't be saved, so they'll be asked for it again)
  useEffect(() => {
    if (!restored || submitted) return;
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ orderType, cardType, customerName, customerPhone, customerEmail, street, apt, city, stateRegion, zip, notes, deliveryMethod, grade, dupGrade, pokemonType, cardName, attackName, hp, hasHolo, holoPattern, hasHolder, hasDuplicate, dupHolo, dupHoloPattern, dupHolder, dupIsSlab, bundle, stickerQty, contentOk })
      );
    } catch {}
  }, [restored, submitted, orderType, cardType, customerName, customerPhone, customerEmail, street, apt, city, stateRegion, zip, notes, deliveryMethod, grade, dupGrade, pokemonType, cardName, attackName, hp, hasHolo, holoPattern, hasHolder, hasDuplicate, dupHolo, dupHoloPattern, dupHolder, dupIsSlab, bundle, stickerQty, contentOk]);

  // Move keyboard / screen reader focus to whichever screen just appeared
  const overlayOpen = isSubmitting || !!submitError;
  useEffect(() => {
    if (overlayOpen) overlayRef.current?.focus();
  }, [overlayOpen, submitError]);
  useEffect(() => {
    if (submitted) receivedRef.current?.focus();
  }, [submitted]);

  const isSticker = orderType === "sticker";
  const isSlab = orderType === "slab";
  const cardBase = isSlab ? SLAB_PRICE : CARD_PRICE;
  const dupSlab = isSlab && dupIsSlab; // a duplicate slab only exists when the primary is a slab
  const duplicateBase = dupSlab ? SLAB_DUPLICATE_PRICE : CARD_DUPLICATE_PRICE;
  const bundleActive = !isSticker && bundle;
  const stickersOn = bundleActive || stickerQty > 0;

  // Add-ons, duplicates and sticker sheets mean different things in each mode, so start them fresh when switching
  const switchOrderType = (type: "slab" | "card" | "sticker") => {
    if (type === orderType) return;
    setOrderType(type);
    setHasHolo(false);
    setHoloPattern("");
    setHasHolder(false);
    setHasDuplicate(false);
    setDupHolo(false);
    setDupHoloPattern("");
    setDupHolder(false);
    setDupIsSlab(false);
    setBundle(false);
    setStickerQty(0);
  };

  // Tapping the bundle (banner or the sticker tile) adds a sticker sheet to the order; tap again to remove it
  const toggleBundle = () => {
    if (bundleActive) {
      setBundle(false);
      setStickerQty(0);
      return;
    }
    setBundle(true);
  };

  // Additional sheets from the dropdown cost EXTRA_STICKER_SHEET_PRICE each on both order types
  const stickerCost = (n: number) => Math.max(0, n) * EXTRA_STICKER_SHEET_PRICE;

  // LIVE PRICING CALCULATION
  const calculateTotal = () => {
    if (isSticker) {
      return STICKER_SHEET_PRICE + stickerCost(stickerQty);
    }
    let total = cardBase; // Primary base ($20 if slabbed)
    if (hasHolo) total += ADDON_PRICE;
    if (hasHolder && !isSlab) total += ADDON_PRICE;
    if (bundle) total += STICKER_ADDON_PRICE + stickerCost(stickerQty); // bundle sheet, then EXTRA_STICKER_SHEET_PRICE each for additional sheets
    if (hasDuplicate) {
      total += duplicateBase; // Duplicate base ($10 if it's a slab)
      if (dupHolo) total += ADDON_PRICE;
      if (dupHolder && !dupSlab) total += ADDON_PRICE;
    }
    return total;
  };

  const itemsTotal = calculateTotal();
  const isPickup = deliveryMethod === "pickup";
  const shippingCost = isPickup ? 0 : SHIPPING_PRICE;
  const totalPrice = itemsTotal + shippingCost; // items + flat shipping (free for pickup)

  // Sends the order. Used by the Submit button and by Retry.
  const submitOrder = () => {
    setSubmitError("");
    setIsSubmitting(true);

    const sendData = async (fileData = "", fileName = "", mimeType = "") => {
      try {
        // Same order number on a retry, so a double send is easy to spot on the sheet
        if (!pendingOrderId.current) pendingOrderId.current = `ITF-${Math.floor(100000 + Math.random() * 900000)}`;
        const orderId = pendingOrderId.current;

        // ONE order = ONE row in the sheet. These summaries are what you read at the table.
        const styleLabel = cardType === "basic" ? "1/2 Art" : "Full Art";
        const finish = describeFinish;
        const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

        // Every charge, so the total can be checked at a glance
        const lines: { label: string; price: number }[] = [];
        if (isSticker) {
          lines.push({ label: "Sticker Sheet", price: STICKER_SHEET_PRICE });
          if (stickerQty > 0) {
            lines.push({ label: plural(stickerQty, "extra sheet"), price: stickerQty * EXTRA_STICKER_SHEET_PRICE });
          }
        } else {
          lines.push({ label: isSlab ? "Slab" : "Card", price: cardBase });
          if (hasHolo) lines.push({ label: holoPattern ? `Holo (${holoPattern})` : "Holo", price: ADDON_PRICE });
          if (hasHolder && !isSlab) lines.push({ label: "Magnetic Holder", price: ADDON_PRICE });
          if (hasDuplicate) {
            lines.push({ label: dupSlab ? "Duplicate Slab" : "Duplicate Card", price: duplicateBase });
            if (dupHolo) lines.push({ label: dupHoloPattern ? `Duplicate Holo (${dupHoloPattern})` : "Duplicate Holo", price: ADDON_PRICE });
            if (dupHolder && !dupSlab) lines.push({ label: "Duplicate Holder", price: ADDON_PRICE });
          }
          if (bundle) {
            lines.push({ label: "Sticker Sheet (bundle)", price: STICKER_ADDON_PRICE });
            if (stickerQty > 0) {
              lines.push({ label: plural(stickerQty, "extra sticker sheet"), price: stickerQty * EXTRA_STICKER_SHEET_PRICE });
            }
          }
        }
        if (!isPickup) lines.push({ label: "Shipping", price: SHIPPING_PRICE });
        const breakdown = lines.map((l) => `${l.label} $${l.price}`).join(" + ");

        // Total sticker sheets in the order (the sheet itself on a sticker order, the bundle sheet on a card order)
        const stickerSheets = isSticker || bundle ? 1 + stickerQty : 0;

        const order = {
          version: 2,
          orderId: orderId,
          customerName: customerName,
          customerPhone: customerPhone,
          channel: "online",
          customerEmail: isPickup ? "" : customerEmail,
          deliveryMethod: isPickup ? "pickup" : "ship",
          shipStreet: isPickup ? "" : street,
          shipApt: isPickup ? "" : apt,
          shipCity: isPickup ? "" : city,
          shipState: isPickup ? "" : stateRegion,
          shipZip: isPickup ? "" : zip,
          shipTo: isPickup
            ? `PICKUP at ${PICKUP_SHOW} (${PICKUP_DETAILS})`
            : `${customerName}, ${street}${apt ? " " + apt : ""}, ${city}, ${stateRegion} ${zip}`,
          // Also written into Notes so it shows on the order sheet without a new column
          contentOk: contentOk ? "Yes" : "No",
          notes: [contentOk ? CONTENT_OK_NOTE : "", notes].filter(Boolean).join(" | "),
          itemsTotal: itemsTotal,
          shipping: shippingCost,
          orderType: isSticker ? "Sticker Sheet" : isSlab ? "Custom Slab" : "Custom Card",
          cardName: cardName,
          attackName: attackName,
          hp: hp,
          grade: isSlab ? grade : "",
          dupGrade: dupSlab ? dupGrade : "",
          pokemonType: pokemonType,
          cardSummary: isSticker ? "Stickers only (no card)" : `${styleLabel}: ${finish(isSlab, hasHolo, hasHolder, holoPattern, isSlab ? grade : "")}`,
          duplicateSummary: !isSticker && hasDuplicate ? finish(dupSlab, dupHolo, dupHolder, dupHoloPattern, dupSlab ? dupGrade : "") : "",
          stickerSummary:
            stickerSheets > 0
              ? isSticker
                ? `${plural(stickerSheets, "sheet")} (${styleLabel})`
                : plural(stickerSheets, "sheet")
              : "",
          breakdown: breakdown,
          orderTotal: totalPrice,
          fileData: fileData,
          fileName: fileName,
          mimeType: mimeType
        };

        console.log("ORDER BEING SENT:", order);

        // Give up after 2 minutes so a dead signal shows the Retry screen instead of spinning forever
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 120000);
        try {
          await fetch(ENDPOINT, {
            method: "POST",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(order),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        pendingOrderId.current = "";
        try { localStorage.removeItem(SAVE_KEY); } catch {}
        setSubmittedOrder(order);
        setIsSubmitting(false);
        setSubmitted(true);
        try { window.scrollTo({ top: 0 }); } catch {}
      } catch (error) {
        console.error("Order submission failed", error);
        setIsSubmitting(false);
        setSubmitError("We couldn't send your order. Check your signal, then tap Retry. Everything you entered is saved.");
      }
    };

    if (photo) {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = (reader.result as string).split(",")[1];
        sendData(base64String, photo.name, photo.type);
      };
      reader.onerror = () => {
        setIsSubmitting(false);
        setSubmitError("We couldn't read your photo. Tap Back to the form and pick it again.");
      };
      reader.readAsDataURL(photo);
    } else {
      sendData();
    }
  };

  const handleSubmitAndPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPickup && NO_SHIP_STATES.includes(stateRegion.trim().toUpperCase())) {
      setShipError("Sorry, we only ship within the continental US. Please use a different address, or choose pickup at our next show.");
      document.getElementById("ship-state")?.focus();
      return;
    }
    setShipError("");
    if (!photo) {
      // The photo picker is hidden, so say so clearly instead of failing silently
      setPhotoMissing(true);
      photoInputRef.current?.focus({ preventScroll: true });
      photoRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    submitOrder();
  };

  return (
    <main className="min-h-screen bg-background text-foreground py-4 sm:py-16 px-3 sm:px-6" style={{ fontFamily: "'Outfit', sans-serif" }}>
      <div {...(overlayOpen ? { inert: "" } : {})} className="max-w-xl mx-auto bg-card border border-border p-4 sm:p-8 md:p-10 rounded-xl relative">
        {/* Accent glow (clipped on its own so the sticky bars can still stick) */}
        <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
          <div className="absolute top-0 right-0 w-48 h-48 blur-[80px] opacity-10" style={{ background: "#b5ff00" }} />
        </div>

        {/* HEADER */}
        <div className="text-center mb-5 sm:mb-8">
          <div className="text-[13px] tracking-[0.15em] uppercase text-primary mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
            In The Fold TCG
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
            Custom Studio Online
          </h1>
          <p className="text-[13px] text-foreground/80 mt-2" style={{ fontFamily: "'Space Mono', monospace" }}>
            Design your custom items below.
          </p>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmitAndPay} className="space-y-6">
            {/* === CUSTOMER INFORMATION === */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 border-b border-border">
              <div>
                <label htmlFor="customer-name" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Customer Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  id="customer-name"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                />
              </div>
              <div>
                <label htmlFor="customer-phone" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Customer Phone <span className="text-red-400">*</span>
                </label>
                <input
                  type="tel"
                  required
                  id="customer-phone"
                  autoComplete="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 555-123-4567"
                  className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                />
              </div>
            </div>

            {/* === SHIPPING ADDRESS === */}
            <div className="pb-6 border-b border-border space-y-4">
              <div id="delivery-label" className="text-[13px] tracking-[0.15em] uppercase text-primary" style={{ fontFamily: "'Space Mono', monospace" }}>
                How do you want to get it?
              </div>
              <div role="group" aria-labelledby="delivery-label" className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod("ship")} aria-pressed={deliveryMethod === "ship"}
                  className={`text-left p-3 border-2 transition-colors ${deliveryMethod === "ship" ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <div className="text-base font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Ship it</div>
                  <div className="text-[13px] text-foreground/80 mt-1">{`$${SHIPPING_PRICE} flat · continental US only`}</div>
                  <div className="text-[13px] text-foreground/80 mt-1 leading-snug">Ships within 7 days of payment</div>
                  {showChristmasCutoff() && (
                    <div className="text-[13px] text-foreground/80 mt-1 leading-snug">{`Christmas order cutoff: ${CHRISTMAS_CUTOFF_LABEL} · ships ground`}</div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMethod("pickup")} aria-pressed={deliveryMethod === "pickup"}
                  className={`text-left p-3 border-2 transition-colors ${deliveryMethod === "pickup" ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <div className="text-base font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Pick up at a show</div>
                  <div className="text-[13px] text-foreground/80 mt-1">{`Free · ${PICKUP_SHOW}`}</div>
                  <div className="text-[13px] text-foreground/80 mt-1 leading-snug">{PICKUP_DETAILS}</div>
                </button>
              </div>
              {isPickup ? null : (
              <div className="grid grid-cols-6 gap-4">
              <div className="col-span-6">
                <label htmlFor="customer-email" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Email <span className="text-red-400">*</span>
                </label>
                <input type="email" required autoComplete="email" id="customer-email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="you@example.com" className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
                <p className="text-[13px] text-foreground/70 mt-2">Your invoice from In The Fold TCG will be sent here.</p>
              </div>
                <div className="col-span-6 text-[13px] text-foreground/80 -mb-1">
                  We ship within the <strong>continental US only</strong> (48 states + DC).
                </div>
              <div className="col-span-6 sm:col-span-4">
                <label htmlFor="ship-street" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>Street Address <span className="text-red-400">*</span></label>
                <input type="text" required autoComplete="address-line1" id="ship-street" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="123 Main St" className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
              </div>
              <div className="col-span-6 sm:col-span-2">
                <label htmlFor="ship-apt" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>Apt / Unit</label>
                <input type="text" autoComplete="address-line2" id="ship-apt" value={apt} onChange={(e) => setApt(e.target.value)} placeholder="Optional" className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
              </div>
              <div className="col-span-6 sm:col-span-3">
                <label htmlFor="ship-city" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>City <span className="text-red-400">*</span></label>
                <input type="text" required autoComplete="address-level2" id="ship-city" value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <label htmlFor="ship-state" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>State <span className="text-red-400">*</span></label>
                <input type="text" required maxLength={2} autoComplete="address-level1" id="ship-state" aria-invalid={!!shipError} aria-describedby={shipError ? "ship-error" : undefined} value={stateRegion} onChange={(e) => setStateRegion(e.target.value.toUpperCase())} placeholder="AZ" className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <label htmlFor="ship-zip" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>ZIP <span className="text-red-400">*</span></label>
                <input type="text" required inputMode="numeric" autoComplete="postal-code" id="ship-zip" value={zip} onChange={(e) => setZip(e.target.value)} placeholder="85001" className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
              </div>
              {shipError && (
                <div id="ship-error" role="alert" className="col-span-6 text-base text-red-400 font-bold leading-snug">{shipError}</div>
              )}
              </div>
              )}
            </div>

            {/* === ORDER TYPE: three tiles across === */}
            <div className="pb-6 border-b border-border">
              <div id="order-type-label" className="block font-semibold text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                What are you ordering?
              </div>
              <div role="group" aria-labelledby="order-type-label" className="grid grid-cols-3 gap-2 sm:gap-4">
                {([
                  { type: "slab", title: "Custom Slab", icon: <SlabIcon />, price: <>${SLAB_PRICE}</>, desc: "Your custom card in a slab" },
                  { type: "card", title: "Custom Card", icon: <CardIcon />, price: <>${CARD_PRICE}</>, desc: "Your photo on a Pokémon card" },
                  { type: "sticker", title: "Custom Sticker Sheet", icon: <StickerSheetIcon />, price: <><WasPrice />${STICKER_SHEET_PRICE}</>, desc: SHOW_STICKER_PROMO ? "" : "9 stickers per sheet" },
                ] as const).map((t) => (
                  <button
                    key={t.type}
                    type="button"
                    onClick={() => switchOrderType(t.type)}
                    aria-pressed={orderType === t.type}
                    className={`h-full p-2 sm:p-4 border text-center transition-all flex flex-col items-center gap-1.5 ${orderType === t.type ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground/80 hover:border-primary/40"}`}
                  >
                    {t.icon}
                    <div className="font-bold uppercase text-[13px] sm:text-base leading-tight" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>{t.title}</div>
                    <div className="text-xl font-bold leading-none" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>{t.price}</div>
                    {t.desc && (
                      <div className="text-[13px] leading-snug opacity-90">{t.desc}</div>
                    )}
                    {t.type === "sticker" && SHOW_STICKER_PROMO && (
                      <div className="text-[13px] font-medium text-primary leading-snug">{STICKER_PROMO_TEXT}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* === PRIMARY SECTION === */}
            <div className="space-y-6 pb-6 border-b border-border">
              <div className="text-base font-bold uppercase text-primary tracking-wider" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                {isSticker ? (
                  <>
                    Sticker Sheet (<WasPrice />${STICKER_SHEET_PRICE})
                    {SHOW_STICKER_PROMO && (
                      <span className="block text-[13px] font-normal normal-case tracking-normal mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                        {STICKER_PROMO_TEXT}
                      </span>
                    )}
                  </>
                ) : (
                  isSlab ? `Custom Slab ($${cardBase})` : `Primary Card ($${cardBase})`
                )}
              </div>

              {/* Card Style */}
              <div>
                <div id="card-style-label" className="block font-semibold text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Card Style <span className="text-red-400">*</span>
                </div>
                <div role="group" aria-labelledby="card-style-label" className="grid grid-cols-2 gap-4">
                  {/* 1/2 Art Button */}
                  <button
                    type="button"
                    onClick={() => setCardType("basic")} aria-pressed={cardType === "basic"}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${cardType === "basic" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground/80 hover:border-primary/40"}`}
                  >
                    <CardIcon />
                    <div>
                      <div className="font-bold uppercase text-[13px]" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>1/2 Art</div>
                      {!isSticker && (
                        <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${cardBase}</div>
                      )}
                    </div>
                  </button>

                  {/* Full Art Button */}
                  <button
                    type="button"
                    onClick={() => setCardType("fullart")} aria-pressed={cardType === "fullart"}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${cardType === "fullart" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground/80 hover:border-primary/40"}`}
                  >
                    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                      <rect x="1" y="1" width="22" height="30" rx="3" />
                      <rect x="2.5" y="2.5" width="19" height="27" rx="2" fill="currentColor" fillOpacity="0.15" />
                      <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
                    </svg>
                    <div>
                      <div className="font-bold uppercase text-[13px]" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Full Art</div>
                      {!isSticker && (
                        <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${cardBase}</div>
                      )}
                    </div>
                  </button>
                </div>
              </div>

              {/* Pokémon Type (both card styles) */}
              <div>
                <label htmlFor="pokemon-type" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Pokémon Type <span className="text-red-400">*</span>
                </label>
                <select
                  id="pokemon-type" value={pokemonType}
                  onChange={(e) => setPokemonType(e.target.value)}
                  className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  <option value="Fire">Fire Type</option>
                  <option value="Water">Water Type</option>
                  <option value="Grass">Grass Type</option>
                  <option value="Electric">Electric Type</option>
                  <option value="Psychic">Psychic Type</option>
                  <option value="Fighting">Fighting Type</option>
                  <option value="Colorless">Colorless Type</option>
                </select>
              </div>

              {isSlab && (
                <div>
                  <label htmlFor="slab-grade" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Slab Grade <span className="text-red-400">*</span>
                  </label>
                  <select id="slab-grade" value={grade} onChange={(e) => setGrade(e.target.value)} required className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {GRADES.map((g) => (
                      <option key={g} value={g}>Grade {g}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Name & Attack */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="card-name" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Name at Top of Card <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    id="card-name" value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    placeholder="e.g. Trainer Mike"
                    className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  />
                </div>
                <div>
                  <label htmlFor="card-hp" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    HP (up to 4 digits) <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{1,4}"
                    maxLength={4}
                    required
                    id="card-hp" value={hp}
                    onChange={(e) => setHp(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="e.g. 120"
                    className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="card-attack" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Attack / Ability & Text <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    id="card-attack" value={attackName}
                    onChange={(e) => setAttackName(e.target.value)}
                    placeholder="e.g. Strike - 100"
                    className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  />
                </div>
              </div>

              {/* Photo Upload */}
              <div ref={photoRef}>
                <label htmlFor="subject-photo" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Subject Photo <span className="text-red-400">*</span>
                </label>
                <label className={`relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary border border-dashed p-4 flex items-center justify-center cursor-pointer bg-background transition-colors ${photoMissing ? "border-red-500 border-2" : "border-foreground/45 hover:border-primary/50"}`}>
                  <Upload aria-hidden="true" size={20} className="text-primary mr-2" />
                  <span className="text-base text-foreground font-medium" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {photo ? photo.name : "Tap to add a photo *"}
                  </span>
                  <input
                    id="subject-photo"
                    ref={photoInputRef}
                    type="file"
                    aria-invalid={photoMissing}
                    aria-describedby={photoMissing ? "photo-error" : undefined}
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setPhoto(e.target.files[0]);
                        setPhotoMissing(false);
                      }
                    }}
                    className="sr-only"
                  />
                </label>
                {photoMissing && (
                  <p id="photo-error" className="mt-2 text-base font-bold text-red-400" role="alert">
                    Please add a photo so we can make your item.
                  </p>
                )}
              </div>

              {/* Primary Add-ons (cards only, stickers can't have holo or a holder) */}
              {!isSticker && (
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                    <input
                      type="checkbox"
                      checked={hasHolo}
                      onChange={(e) => {
                        setHasHolo(e.target.checked);
                        if (!e.target.checked) setHoloPattern("");
                      }}
                      className="accent-primary"
                    />
                    <span className="text-[13px]" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Add Holo Layer <strong className="text-primary">(+${ADDON_PRICE})</strong>
                    </span>
                  </label>
                  {!isSlab && (
                  <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                    <input
                      type="checkbox"
                      checked={hasHolder}
                      onChange={(e) => setHasHolder(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="text-[13px]" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Magnetic Holder <strong className="text-primary">(+${ADDON_PRICE})</strong>
                    </span>
                  </label>
                )}
                </div>
              )}

              {/* Holo pattern: appears once Add Holo is checked */}
              {!isSticker && hasHolo && (
                <div>
                  <label htmlFor="holo-pattern" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Holo Pattern <span className="text-red-400">*</span>
                  </label>
                  <select
                    id="holo-pattern" value={holoPattern}
                    onChange={(e) => setHoloPattern(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    <option value="" disabled>Choose a holo pattern</option>
                    {HOLO_PATTERNS.map((pattern) => (
                      <option key={pattern} value={pattern}>{pattern}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* DUPLICATE (card orders only): a duplicate card or a duplicate slab, whatever the primary is */}
            {!isSticker && (!hasDuplicate ? (
              <button
                type="button"
                onClick={() => {
                  setHasDuplicate(true);
                  setDupIsSlab(isSlab); // starts matching the primary, but it's their choice
                }}
                className="w-full py-3 border border-dashed border-border text-[13px] uppercase tracking-widest text-foreground/80 hover:text-primary hover:border-primary/50 transition-colors flex items-center justify-center gap-2"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                <Plus aria-hidden="true" size={16} />{" "}
                {isSlab
                  ? `Add A Duplicate (Card $${CARD_DUPLICATE_PRICE} · Slab $${SLAB_DUPLICATE_PRICE})`
                  : `Add A Duplicate Card ($${CARD_DUPLICATE_PRICE})`}
              </button>
            ) : (
              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex justify-between items-center mb-4">
                  <span className="font-bold text-base uppercase tracking-wider" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                    {isSlab ? "Duplicate" : `Duplicate Card ($${CARD_DUPLICATE_PRICE})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHasDuplicate(false)}
                    className="text-[13px] text-red-400 hover:underline"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    [Remove Duplicate]
                  </button>
                </div>

                {isSlab && (
                <div role="group" aria-label="Duplicate type" className="grid grid-cols-2 gap-4 mb-4">
                  <button
                    type="button"
                    onClick={() => setDupIsSlab(false)}
                    aria-pressed={!dupSlab}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${!dupSlab ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground/80 hover:border-primary/40"}`}
                  >
                    <CardIcon />
                    <div>
                      <div className="font-bold uppercase text-[13px]" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Duplicate Card</div>
                      <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${CARD_DUPLICATE_PRICE}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDupIsSlab(true);
                      setDupHolder(false); // a slab replaces the magnetic holder
                    }}
                    aria-pressed={dupSlab}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${dupSlab ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground/80 hover:border-primary/40"}`}
                  >
                    <SlabIcon />
                    <div>
                      <div className="font-bold uppercase text-[13px]" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Duplicate Slab</div>
                      <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${SLAB_DUPLICATE_PRICE}{CREDIT && " · half off"}</div>
                      {CREDIT && <div className="text-[13px] text-primary mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>{CREDIT}</div>}
                    </div>
                  </button>
                </div>
                )}

                {dupSlab && (
                <div className="mb-4">
                  <label htmlFor="dup-slab-grade" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Duplicate Slab Grade <span className="text-red-400">*</span>
                  </label>
                  <select id="dup-slab-grade" value={dupGrade} onChange={(e) => setDupGrade(e.target.value)} required className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {GRADES.map((g) => (
                      <option key={g} value={g}>Grade {g}</option>
                    ))}
                  </select>
                </div>
              )}

                <div className="grid grid-cols-2 gap-4">
                  <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                    <input
                      type="checkbox"
                      checked={dupHolo}
                      onChange={(e) => {
                        setDupHolo(e.target.checked);
                        if (!e.target.checked) setDupHoloPattern("");
                      }}
                      className="accent-primary"
                    />
                    <span className="text-[13px]" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Add Holo Layer <strong className="text-primary">(+${ADDON_PRICE})</strong>
                    </span>
                  </label>
                  {!dupSlab && (
                    <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                      <input
                        type="checkbox"
                        checked={dupHolder}
                        onChange={(e) => setDupHolder(e.target.checked)}
                        className="accent-primary"
                      />
                      <span className="text-[13px]" style={{ fontFamily: "'Space Mono', monospace" }}>
                        Magnetic Holder <strong className="text-primary">(+${ADDON_PRICE})</strong>
                      </span>
                    </label>
                  )}
                </div>
                {dupHolo && (
                  <div className="mt-4">
                    <label htmlFor="dup-holo-pattern" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Duplicate Holo Pattern <span className="text-red-400">*</span>
                    </label>
                    <select
                      id="dup-holo-pattern" value={dupHoloPattern}
                      onChange={(e) => setDupHoloPattern(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                      style={{ fontFamily: "'Space Mono', monospace" }}
                    >
                      <option value="" disabled>Choose a holo pattern</option>
                      {HOLO_PATTERNS.map((pattern) => (
                        <option key={pattern} value={pattern}>{pattern}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))}

            {/* STICKER SHEET TILE. On card and slab orders this tile IS the Bundle Deal: tap to add the first sheet, then add extra sheets from the dropdown inside the same tile. */}
            <div
              className={`border transition-all ${stickersOn ? "border-primary bg-primary/10 text-primary" : isSticker ? "border-border bg-background text-foreground/80 hover:border-primary/40" : "border-primary/30 bg-primary/5 text-foreground hover:border-primary/60"}`}
            >
              {isSticker ? (
                <div className="p-4 flex items-center gap-3.5">
                  <StickerSheetIcon />
                  <div className="flex-1">
                    <div className="font-bold uppercase text-base" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Add a Second Sticker Sheet for <WasPrice />${EXTRA_STICKER_SHEET_PRICE}</div>
                    <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>
                      9 stickers (3 rows of 3) per sheet
                    </div>
                    {SHOW_STICKER_PROMO && (
                      <div className="text-[13px] text-primary mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                        {STICKER_PROMO_TEXT}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={toggleBundle}
                  aria-pressed={bundleActive}
                  className="w-full p-4 text-left flex items-center gap-3.5"
                >
                  <StickerSheetIcon />
                  <div className="flex-1">
                    <div className="text-[13px] tracking-[0.15em] uppercase text-primary mb-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Bundle Deal{CREDIT && ` · ${CREDIT}`}
                    </div>
                    <div className="font-bold uppercase text-base" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Add a Sticker Sheet to Your {isSlab ? "Slab" : "Card"}</div>
                    <div className="text-[13px] opacity-90 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>
                      {isSlab
                        ? `Sticker sheet +$${STICKER_ADDON_PRICE} with your slab`
                        : `Custom Card + Sticker Sheet = $${BUNDLE_PRICE} (save $${BUNDLE_SAVINGS})`}
                    </div>
                    <div className="text-[13px] opacity-90" style={{ fontFamily: "'Space Mono', monospace" }}>
                      9 stickers (3 rows of 3) per sheet
                    </div>
                  </div>
                  <span className="text-[13px] uppercase tracking-widest shrink-0" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {bundleActive ? "Added" : "+ Add"}
                  </span>
                </button>
              )}

              {(isSticker || bundleActive) && (
                <div className={`px-4 pb-4 ${isSticker ? "" : "border-t border-border pt-4"}`}>
                  {!isSticker && (
                    <>
                      <div className="font-bold uppercase text-base mb-1" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                        Add a Second Sticker Sheet for <WasPrice />${EXTRA_STICKER_SHEET_PRICE}
                      </div>
                      {SHOW_STICKER_PROMO && (
                        <div className="text-[13px] text-primary mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                          {STICKER_PROMO_TEXT}
                        </div>
                      )}
                    </>
                  )}
                  <label
                    htmlFor="sticker-qty"
                    className="block text-[13px] uppercase tracking-wider mb-2"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    Extra Sheets: <WasPrice />${EXTRA_STICKER_SHEET_PRICE} each
                  </label>
                  <select
                    id="sticker-qty"
                    value={stickerQty}
                    onChange={(e) => setStickerQty(Number(e.target.value))}
                    className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    {Array.from({ length: MAX_STICKER_SHEETS + 1 }, (_, n) => n).map((n) => (
                      <option key={n} value={n}>
                        {n === 0
                          ? "None"
                          : n === 1
                            ? `Add a second sticker sheet (+$${stickerCost(n)})`
                            : `Add ${n} more sheets, ${n + 1} total (+$${stickerCost(n)})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* === NOTES === */}
            <div>
              <label htmlFor="order-notes" className="block text-[13px] uppercase tracking-wider text-foreground/80 mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>Notes (optional)</label>
              <textarea rows={3} id="order-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything we should know? Gift note, special request, questions..." className="w-full px-4 py-3 bg-background border border-foreground/45 text-base text-foreground focus:outline-none focus:border-primary" style={{ fontFamily: "'Space Mono', monospace" }} />
            </div>

            {/* === CONTENT PERMISSION: optional and never pre-checked === */}
            <label htmlFor="content-ok" className={`flex items-start gap-3.5 p-4 border cursor-pointer transition-all ${contentOk ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/40"}`}>
              <input
                id="content-ok"
                type="checkbox"
                checked={contentOk}
                onChange={(e) => setContentOk(e.target.checked)}
                className="w-5 h-5 mt-0.5 shrink-0 accent-[#b5ff00]"
              />
              <span>
                <span className="block text-base font-bold">Make my order famous! (optional)</span>
                <span className="block text-[13px] leading-relaxed text-foreground/90 mt-1">
                  Yes, In The Fold TCG can show off my photo and finished item on social media and its website. Think
                  behind-the-scenes videos of it being made, or a star moment at a show! Everyone in my photo (or their parent, if
                  under 18) is in on the fun and okay with this.
                </span>
              </span>
            </label>

            {/* === ORDER TERMS: shown before Place Order === */}
            <p className="text-[13px] leading-relaxed text-foreground/90">
              <strong>All custom orders are final sale: no refunds.</strong> By placing an order, you agree to our{" "}
              <a href="/policies" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                Order &amp; Refund Policy<span className="sr-only"> (opens in a new tab)</span>
              </a>{" "}
              and{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                Privacy Policy<span className="sr-only"> (opens in a new tab)</span>
              </a>
              , and confirm you have permission to use your photo.
            </p>

            {/* STICKY TOTAL & SUBMIT BAR: always visible at the bottom of the phone screen */}
            <div
              className="sticky bottom-0 z-30 -mx-4 sm:-mx-8 md:-mx-10 px-4 sm:px-8 md:px-10 pt-3 bg-card/95 backdrop-blur border-t border-border shadow-[0_-8px_20px_rgba(0,0,0,0.45)]"
              style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
            >
              <div className="flex items-center justify-between gap-3">
                <div role="status" aria-atomic="true">
                  <div className="text-[13px] uppercase text-foreground/80 tracking-widest" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Total
                  </div>
                  <div data-testid="total" className="text-3xl font-bold text-primary leading-none" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                    ${totalPrice}.00
                  </div>
                  <div className="text-[13px] text-foreground/80 mt-1">{isPickup ? `Items $${itemsTotal} · free pickup` : `Items $${itemsTotal} + $${SHIPPING_PRICE} shipping`}</div>
                </div>
                <button
                  ref={submitButtonRef}
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 sm:flex-none px-6 py-4 bg-primary text-primary-foreground text-base tracking-widest uppercase font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  <CreditCard aria-hidden="true" size={18} /> Place Order
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="text-center py-2 space-y-5">
            <CheckCircle2 aria-hidden="true" size={56} className="text-primary mx-auto" />
            <h2 ref={receivedRef} tabIndex={-1} className="text-3xl font-bold uppercase focus:outline-none" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
              Order Received!
            </h2>

            <div className="border-2 border-primary bg-primary/10 py-5 px-3">
              <div className="text-[13px] uppercase tracking-widest text-foreground/80" style={{ fontFamily: "'Space Mono', monospace" }}>Your order number</div>
              <div data-testid="order-number" className="text-4xl font-bold tracking-wider text-primary mt-1" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                {submittedOrder?.orderId}
              </div>
            </div>

            <p className="text-lg font-bold leading-snug">
              {submittedOrder?.deliveryMethod === "pickup"
                ? "Your order is in! We will be in touch about payment."
                : "Your invoice is on its way! Keep an eye on your inbox (and your spam folder)."}
            </p>

            <div className="text-left border border-border bg-background p-4 space-y-2 text-base">
              <div className="flex justify-between gap-3"><span className="text-foreground/80">Name</span><strong>{submittedOrder?.customerName}</strong></div>
              {submittedOrder?.deliveryMethod !== "pickup" ? (
                <div className="flex justify-between gap-3"><span className="text-foreground/80">Invoice to</span><strong className="text-right break-all">{submittedOrder?.customerEmail}</strong></div>
              ) : (
                <div className="flex justify-between gap-3"><span className="text-foreground/80">Phone</span><strong className="text-right">{submittedOrder?.customerPhone}</strong></div>
              )}
              <div className="flex justify-between gap-3"><span className="text-foreground/80">{submittedOrder?.deliveryMethod === "pickup" ? "Pickup" : "Ship to"}</span><strong className="text-right">{submittedOrder?.shipTo}</strong></div>
              <div className="flex justify-between gap-3"><span className="text-foreground/80">Item</span><strong className="text-right">{submittedOrder?.cardSummary}</strong></div>
              {submittedOrder?.duplicateSummary ? (
                <div className="flex justify-between gap-3"><span className="text-foreground/80">Duplicate</span><strong className="text-right">{submittedOrder.duplicateSummary}</strong></div>
              ) : null}
              {submittedOrder?.stickerSummary ? (
                <div className="flex justify-between gap-3"><span className="text-foreground/80">Stickers</span><strong className="text-right">{submittedOrder.stickerSummary}</strong></div>
              ) : null}
              <div className="flex justify-between items-center gap-3 border-t border-border pt-3 text-xl">
                <span>{submittedOrder?.deliveryMethod === "pickup" ? "Total" : `Total (incl. $${submittedOrder?.shipping} shipping)`}</span>
                <strong className="text-primary">${submittedOrder?.orderTotal}.00</strong>
              </div>
            </div>

            <p className="text-[13px] text-foreground/80 max-w-sm mx-auto leading-relaxed" style={{ fontFamily: "'Space Mono', monospace" }}>
              Order of ${submittedOrder?.orderTotal}.00 received.{" "}
              {submittedOrder?.deliveryMethod === "pickup"
                ? `We will reach out at the phone number above to take payment. Once it is paid, your custom creation goes into production and we will have it ready for you at ${PICKUP_SHOW}. Questions? Message us with your order number.`
                : "We will email a secure invoice from Sixfold Holdings (the company behind In The Fold TCG) to the address above. Once it is paid, your custom creation goes straight into production and we pack it up to ship. Questions? Reply to the invoice or message us with your order number."}
            </p>
            <button
              onClick={() => {
                setSubmitted(false);
                setSubmittedOrder(null);
                setPhoto(null);
                setContentOk(false);
                setHasDuplicate(false);
                setHasHolo(false);
                setHoloPattern("");
                setHasHolder(false);
                setDupHolo(false);
                setDupHoloPattern("");
                setDupHolder(false);
                setDupIsSlab(false);
                setBundle(false);
                setStickerQty(0);
              }}
              className="px-6 py-4 border border-border text-base tracking-widest uppercase hover:text-primary transition-colors mt-2"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Create Another Order
            </button>
          </div>
        )}
      </div>

      <PolicyLinks newTab className="mt-8" />

      {/* Sending / couldn't-send screen */}
      {(isSubmitting || submitError) && (
        <div
          ref={overlayRef}
          tabIndex={-1}
          role={submitError ? "alertdialog" : "dialog"}
          aria-modal="true"
          aria-labelledby="send-title"
          aria-describedby="send-text"
          className="fixed inset-0 z-50 bg-background/95 focus:outline-none flex items-center justify-center px-6">
          <div className="max-w-sm w-full text-center space-y-5">
            {isSubmitting ? (
              <>
                <div className="mx-auto w-14 h-14 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                <div id="send-title" className="text-2xl font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Sending your order…</div>
                <p id="send-text" className="text-lg leading-snug">Please keep this page open until you see your order number.</p>
              </>
            ) : (
              <>
                <div id="send-title" className="text-2xl font-bold uppercase text-red-400" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Not sent yet</div>
                <p id="send-text" className="text-lg leading-snug">{submitError}</p>
                <button
                  type="button"
                  onClick={submitOrder}
                  className="w-full px-6 py-4 bg-primary text-primary-foreground text-base tracking-widest uppercase font-bold"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError("");
                    setTimeout(() => submitButtonRef.current?.focus(), 0);
                  }}
                  className="w-full px-6 py-3 border border-border text-base tracking-widest uppercase"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  Back to the form
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

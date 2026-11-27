import { useEffect, useState } from "react";
import { Upload, Sparkles, CreditCard, CheckCircle2, Plus, Trash2 } from "lucide-react";

// Where orders get sent (your Apps Script Web app URL). Make sure this matches your current deployment.
const ENDPOINT = "https://script.google.com/macros/s/AKfycbyr6xDrHewbAprFeywPwdRydmV12_-6nji8eEVkv2uc1ju_fBAWA_As0jCwMimtg6cb/exec";

// PRICING: change a number here and the buttons, banner, total and order rows all follow.
const CARD_PRICE = 12; // 1/2 art and full art
const SLAB_PRICE = 20; // custom card in a slab (holo is still +$2, so $22 with holo)
const ADDON_PRICE = 2; // holo layer / magnetic holder, each
const CARD_DUPLICATE_PRICE = 8; // extra copy of a card
const SLAB_DUPLICATE_PRICE = 10; // extra copy of a slabbed card: buy one, get one half off (holo is still +$2)
const STICKER_SHEET_PRICE = 5; // sticker sheet ordered by itself (Black Friday special price)
const EXTRA_STICKER_SHEET_PRICE = 5; // each additional sticker sheet
const MAX_STICKER_SHEETS = 100; // most sticker sheets one order can have
const BUNDLE_PRICE = 15; // card + sticker sheet together
const STICKER_ADDON_PRICE = BUNDLE_PRICE - CARD_PRICE; // what the first sticker sheet adds to a card order (bundle)
const BUNDLE_SAVINGS = CARD_PRICE + STICKER_SHEET_PRICE - BUNDLE_PRICE;

// Black Friday sticker sheet promo. Set SHOW_STICKER_PROMO to false when it ends and the label and crossed-out price disappear everywhere.
const SHOW_STICKER_PROMO = true;
const STICKER_PROMO_TEXT = "Black Friday Special";

// Crossed-out regular price shown before the sale price on sticker sheets. Hidden when the promo is off.
const REGULAR_STICKER_PRICE = 10;
function WasPrice() {
  if (!SHOW_STICKER_PROMO) return null;
  return <span className="text-red-500 line-through mr-1.5">${REGULAR_STICKER_PRICE}</span>;
}

// Icon: a single card
function CardIcon() {
  return (
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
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
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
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
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="22" height="30" rx="2.5" />
      <rect x="3" y="3" width="18" height="5" rx="1" fill="currentColor" fillOpacity="0.2" />
      <rect x="5" y="11" width="14" height="18" rx="1.5" fill="currentColor" fillOpacity="0.1" />
    </svg>
  );
}

export default function CustomCard() {
  useEffect(() => {
    document.title = "In The Fold TCG - Custom Cards";
  }, []);

  // What they're ordering: a custom card or a sticker sheet by itself
  const [orderType, setOrderType] = useState<"card" | "sticker">("card");

  // Primary Card State
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [cardType, setCardType] = useState<"basic" | "fullart">("basic");
  const [pokemonType, setPokemonType] = useState("Fire");
  const [cardName, setCardName] = useState("");
  const [attackName, setAttackName] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [hasHolo, setHasHolo] = useState(false);
  const [hasHolder, setHasHolder] = useState(false);

  // Slab option (card orders only): the card goes in a slab
  const [isSlab, setIsSlab] = useState(false);

  // Duplicate card State (card orders only)
  const [hasDuplicate, setHasDuplicate] = useState(false);
  const [dupHolo, setDupHolo] = useState(false);
  const [dupHolder, setDupHolder] = useState(false);
  const [dupIsSlab, setDupIsSlab] = useState(false); // duplicate is a slab (their choice, independent of the primary)

  // Bundle (card orders): tapping the bundle banner adds one sticker sheet automatically
  const [bundle, setBundle] = useState(false);

  // ADDITIONAL sticker sheets from the dropdown. On a card order they come after the bundle's sheet; on a sticker order, after the sheet being ordered.
  const [stickerQty, setStickerQty] = useState(0);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const isSticker = orderType === "sticker";
  const cardBase = isSlab ? SLAB_PRICE : CARD_PRICE;
  const duplicateBase = dupIsSlab ? SLAB_DUPLICATE_PRICE : CARD_DUPLICATE_PRICE;
  const bundleActive = !isSticker && bundle;
  const stickersOn = bundleActive || stickerQty > 0;

  // Add-ons, duplicates and sticker sheets mean different things in each mode, so start them fresh when switching
  const switchOrderType = (type: "card" | "sticker") => {
    if (type === orderType) return;
    setOrderType(type);
    setHasHolo(false);
    setHasHolder(false);
    setHasDuplicate(false);
    setDupHolo(false);
    setDupHolder(false);
    setDupIsSlab(false);
    setIsSlab(false);
    setBundle(false);
    setStickerQty(0);
  };

  // Slabbing a card replaces the magnetic holder, so turning the slab on clears it
  const toggleSlab = () => {
    const next = !isSlab;
    setIsSlab(next);
    if (next) setHasHolder(false);
  };

  // Tapping the bundle banner puts them on a card order with a sticker sheet already added (tap again to remove it)
  const toggleBundle = () => {
    if (bundleActive) {
      setBundle(false);
      setStickerQty(0);
      return;
    }
    if (isSticker) {
      setOrderType("card");
      setStickerQty(0);
    }
    setBundle(true);
  };

  // Additional sheets from the dropdown are $5 each on both order types
  const stickerCost = (n: number) => Math.max(0, n) * EXTRA_STICKER_SHEET_PRICE;

  // LIVE PRICING CALCULATION
  const calculateTotal = () => {
    if (isSticker) {
      return STICKER_SHEET_PRICE + stickerCost(stickerQty);
    }
    let total = cardBase; // Primary base ($20 if slabbed)
    if (hasHolo) total += ADDON_PRICE;
    if (hasHolder && !isSlab) total += ADDON_PRICE;
    if (bundle) total += STICKER_ADDON_PRICE + stickerCost(stickerQty); // bundle sheet, then $5 each for additional sheets
    if (hasDuplicate) {
      total += duplicateBase; // Duplicate base ($10 if it's a slab)
      if (dupHolo) total += ADDON_PRICE;
      if (dupHolder && !dupIsSlab) total += ADDON_PRICE;
    }
    return total;
  };

  const totalPrice = calculateTotal();

  const handleSubmitAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);


    const sendData = async (fileData = "", fileName = "", mimeType = "") => {
      try {
        const orderId = `ITF-${Math.floor(100000 + Math.random() * 900000)}`;

        // ONE order = ONE row in the sheet. These summaries are what you read at the table.
        const styleLabel = cardType === "basic" ? "1/2 Art" : "Full Art";
        const finish = (slab: boolean, holo: boolean, holder: boolean) =>
          [slab ? "Slab" : "Card", holo ? "Holo" : "", holder && !slab ? "Magnetic Holder" : ""]
            .filter(Boolean)
            .join(" + ");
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
          if (hasHolo) lines.push({ label: "Holo", price: ADDON_PRICE });
          if (hasHolder && !isSlab) lines.push({ label: "Magnetic Holder", price: ADDON_PRICE });
          if (hasDuplicate) {
            lines.push({ label: dupIsSlab ? "Duplicate Slab" : "Duplicate Card", price: duplicateBase });
            if (dupHolo) lines.push({ label: "Duplicate Holo", price: ADDON_PRICE });
            if (dupHolder && !dupIsSlab) lines.push({ label: "Duplicate Holder", price: ADDON_PRICE });
          }
          if (bundle) {
            lines.push({ label: "Sticker Sheet (bundle)", price: STICKER_ADDON_PRICE });
            if (stickerQty > 0) {
              lines.push({ label: plural(stickerQty, "extra sticker sheet"), price: stickerQty * EXTRA_STICKER_SHEET_PRICE });
            }
          }
        }
        const breakdown = lines.map((l) => `${l.label} $${l.price}`).join(" + ");

        // Total sticker sheets in the order (the sheet itself on a sticker order, the bundle sheet on a card order)
        const stickerSheets = isSticker || bundle ? 1 + stickerQty : 0;

        const order = {
          version: 2,
          orderId: orderId,
          customerName: customerName,
          customerPhone: customerPhone,
          orderType: isSticker ? "Sticker Sheet" : "Custom Card",
          cardName: cardName,
          attackName: attackName,
          pokemonType: pokemonType,
          cardSummary: isSticker ? "Stickers only (no card)" : `${styleLabel}: ${finish(isSlab, hasHolo, hasHolder)}`,
          duplicateSummary: !isSticker && hasDuplicate ? finish(dupIsSlab, dupHolo, dupHolder) : "",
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

        await fetch(ENDPOINT, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(order),
        });

        setIsSubmitting(false);
        setSubmitted(true);
      } catch (error) {
        console.error("Order submission failed", error);
        setIsSubmitting(false);
        alert("Something went wrong saving your order. Please try again.");
      }
    };

    if (photo) {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        sendData(base64String, photo.name, photo.type);
      };
      reader.readAsDataURL(photo);
    } else {
      sendData();
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-20 px-6" style={{ fontFamily: "'Outfit', sans-serif" }}>
      <div className="max-w-xl mx-auto bg-card border border-border p-8 md:p-10 rounded-xl relative overflow-hidden">
        {/* Accent glow */}
        <div className="absolute top-0 right-0 w-48 h-48 pointer-events-none blur-[80px] opacity-10" style={{ background: "#b5ff00" }} />

        {/* HEADER */}
        <div className="text-center mb-8">
          <div className="text-xs tracking-[0.3em] uppercase text-primary mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
            In The Fold TCG
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
            Custom Card Form
          </h1>
          <p className="text-xs text-muted-foreground mt-2" style={{ fontFamily: "'Space Mono', monospace" }}>
            {isSticker
              ? "Design your sticker sheet below. Total updates as you add options."
              : "Design your custom cards below. Total updates with add-ons."}
          </p>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmitAndPay} className="space-y-8">
            {/* === BUNDLE BANNER (tap to add the bundle) === */}
            <button
              type="button"
              onClick={toggleBundle}
              aria-pressed={bundleActive}
              className="w-full p-4 border text-center transition-all hover:opacity-90 cursor-pointer"
              style={{
                borderColor: bundleActive ? "#b5ff00" : "rgba(181,255,0,0.3)",
                background: bundleActive ? "rgba(181,255,0,0.12)" : "rgba(181,255,0,0.05)",
              }}
            >
              <div className="text-[10px] tracking-[0.3em] uppercase text-primary mb-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                Bundle Deal
              </div>
              <div className="text-sm font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                Custom Card + Sticker Sheet = ${BUNDLE_PRICE}
              </div>
              {SHOW_STICKER_PROMO && (
                <div className="text-[10px] text-primary mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                  {STICKER_PROMO_TEXT}
                </div>
              )}
              <div className="text-[10px] text-muted-foreground mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                {bundleActive
                  ? "Bundle applied: a sticker sheet is included. Tap to remove."
                  : `Tap to add this bundle to your order (save $${BUNDLE_SAVINGS}).`}
              </div>
            </button>

            {/* === ORDER TYPE === */}
            <div className="pb-6 border-b border-border">
              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                What are you ordering?
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => switchOrderType("card")}
                  aria-pressed={!isSticker}
                  className={`p-4 border text-left transition-all flex items-center gap-3.5 ${!isSticker ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                >
                  <CardIcon />
                  <div>
                    <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Custom Card</div>
                    <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${CARD_PRICE}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => switchOrderType("sticker")}
                  aria-pressed={isSticker}
                  className={`p-4 border text-left transition-all flex items-center gap-3.5 ${isSticker ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                >
                  <StickerSheetIcon />
                  <div>
                    <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Sticker Sheet</div>
                    <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}><WasPrice />${STICKER_SHEET_PRICE}</div>
                    {SHOW_STICKER_PROMO && (
                      <div className="text-[10px] text-primary mt-1 leading-tight" style={{ fontFamily: "'Space Mono', monospace" }}>
                        {STICKER_PROMO_TEXT}
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* === CUSTOMER INFORMATION === */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 border-b border-border">
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Customer Phone <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 555-123-4567"
                  className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                />
              </div>
            </div>

            {/* === PRIMARY SECTION === */}
            <div className="space-y-6 pb-6 border-b border-border">
              <div className="text-sm font-bold uppercase text-primary tracking-wider" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                {isSticker ? (
                  <>
                    Sticker Sheet (<WasPrice />${STICKER_SHEET_PRICE})
                    {SHOW_STICKER_PROMO && (
                      <span className="block text-[10px] font-normal normal-case tracking-normal mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                        {STICKER_PROMO_TEXT}
                      </span>
                    )}
                  </>
                ) : (
                  `Primary Card ($${cardBase})`
                )}
              </div>

              {/* Card Style */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Card Style <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-4">
                  {/* 1/2 Art Button */}
                  <button
                    type="button"
                    onClick={() => setCardType("basic")}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${cardType === "basic" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                  >
                    <CardIcon />
                    <div>
                      <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>1/2 Art</div>
                      {!isSticker && (
                        <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${cardBase}</div>
                      )}
                    </div>
                  </button>

                  {/* Full Art Button */}
                  <button
                    type="button"
                    onClick={() => setCardType("fullart")}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${cardType === "fullart" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                  >
                    <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="1" y="1" width="22" height="30" rx="3" />
                      <rect x="2.5" y="2.5" width="19" height="27" rx="2" fill="currentColor" fillOpacity="0.15" />
                      <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
                    </svg>
                    <div>
                      <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Full Art</div>
                      {!isSticker && (
                        <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${cardBase}</div>
                      )}
                    </div>
                  </button>
                </div>
              </div>

              {/* Slab option (card orders only) */}
              {!isSticker && (
                <button
                  type="button"
                  onClick={toggleSlab}
                  aria-pressed={isSlab}
                  className={`w-full p-4 border text-left transition-all flex items-center gap-3.5 ${isSlab ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                >
                  <SlabIcon />
                  <div className="flex-1">
                    <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Put It In A Slab</div>
                    <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>
                      ${SLAB_PRICE} total · ${SLAB_PRICE + ADDON_PRICE} with holo
                    </div>
                  </div>
                  <span className="text-[10px] uppercase tracking-widest shrink-0" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {isSlab ? "Added" : "+ Add"}
                  </span>
                </button>
              )}

              {/* Pokémon Type (both card styles) */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Pokémon Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={pokemonType}
                  onChange={(e) => setPokemonType(e.target.value)}
                  className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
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

              {/* Name & Attack */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Name at Top of Card <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    placeholder="e.g. Trainer Mike"
                    className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                    Attack / Ability & Text <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={attackName}
                    onChange={(e) => setAttackName(e.target.value)}
                    placeholder="e.g. Strike - 100"
                    className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  />
                </div>
              </div>

              {/* Photo Upload */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-2" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Subject Photo <span className="text-red-500">*</span>
                </label>
                <label className="border border-dashed border-border hover:border-primary/50 p-4 flex items-center justify-center cursor-pointer bg-background transition-colors">
                  <Upload size={18} className="text-primary mr-2" />
                  <span className="text-xs text-foreground font-medium" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {photo ? photo.name : "Select photo *"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => e.target.files && setPhoto(e.target.files[0])}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Primary Add-ons (cards only, stickers can't have holo or a holder) */}
              {!isSticker && (
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                    <input
                      type="checkbox"
                      checked={hasHolo}
                      onChange={(e) => setHasHolo(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="text-xs" style={{ fontFamily: "'Space Mono', monospace" }}>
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
                    <span className="text-xs" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Magnetic Holder <strong className="text-primary">(+${ADDON_PRICE})</strong>
                    </span>
                  </label>
                )}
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
                className="w-full py-3 border border-dashed border-border text-xs uppercase tracking-widest text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors flex items-center justify-center gap-2"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                <Plus size={16} />{" "}
                Add A Duplicate (Card ${CARD_DUPLICATE_PRICE} · Slab ${SLAB_DUPLICATE_PRICE})
              </button>
            ) : (
              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex justify-between items-center mb-4">
                  <span className="font-bold text-sm uppercase tracking-wider" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                    Duplicate
                  </span>
                  <button
                    type="button"
                    onClick={() => setHasDuplicate(false)}
                    className="text-xs text-red-500 hover:underline"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    [Remove Duplicate]
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <button
                    type="button"
                    onClick={() => setDupIsSlab(false)}
                    aria-pressed={!dupIsSlab}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${!dupIsSlab ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                  >
                    <CardIcon />
                    <div>
                      <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Duplicate Card</div>
                      <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${CARD_DUPLICATE_PRICE}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDupIsSlab(true);
                      setDupHolder(false); // a slab replaces the magnetic holder
                    }}
                    aria-pressed={dupIsSlab}
                    className={`p-4 border text-left transition-all flex items-center gap-3.5 ${dupIsSlab ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
                  >
                    <SlabIcon />
                    <div>
                      <div className="font-bold uppercase text-xs" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Duplicate Slab</div>
                      <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>${SLAB_DUPLICATE_PRICE} · half off</div>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                    <input
                      type="checkbox"
                      checked={dupHolo}
                      onChange={(e) => setDupHolo(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="text-xs" style={{ fontFamily: "'Space Mono', monospace" }}>
                      Add Holo Layer <strong className="text-primary">(+${ADDON_PRICE})</strong>
                    </span>
                  </label>
                  {!dupIsSlab && (
                    <label className="flex items-center gap-3 p-3 border border-border bg-background cursor-pointer hover:border-primary/50">
                      <input
                        type="checkbox"
                        checked={dupHolder}
                        onChange={(e) => setDupHolder(e.target.checked)}
                        className="accent-primary"
                      />
                      <span className="text-xs" style={{ fontFamily: "'Space Mono', monospace" }}>
                        Magnetic Holder <strong className="text-primary">(+${ADDON_PRICE})</strong>
                      </span>
                    </label>
                  )}
                </div>
              </div>
            ))}

            {/* STICKER SHEETS TILE: always visible. Card orders add a sticker sheet here (same as tapping the bundle banner), then can add extra sheets from the dropdown. */}
            <div
              className={`border transition-all ${stickersOn ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:border-primary/40"}`}
            >
              {isSticker ? (
                <div className="p-4 flex items-center gap-3.5">
                  <StickerSheetIcon />
                  <div className="flex-1">
                    <div className="font-bold uppercase text-sm" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Add a Second Sticker Sheet for <WasPrice />${EXTRA_STICKER_SHEET_PRICE}</div>
                    <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>
                      9 stickers (3 rows of 3) per sheet
                    </div>
                    {SHOW_STICKER_PROMO && (
                      <div className="text-[10px] text-primary mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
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
                    <div className="font-bold uppercase text-sm" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>Add a Sticker Sheet to Your Card</div>
                    <div className="text-[10px] opacity-80 mt-0.5" style={{ fontFamily: "'Space Mono', monospace" }}>
                      9 stickers (3 rows of 3) · +${STICKER_ADDON_PRICE} bundle price
                    </div>
                    {SHOW_STICKER_PROMO && (
                      <div className="text-[10px] text-primary mt-1" style={{ fontFamily: "'Space Mono', monospace" }}>
                        {STICKER_PROMO_TEXT}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] uppercase tracking-widest shrink-0" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {bundleActive ? "Added" : "+ Add"}
                  </span>
                </button>
              )}

              {(isSticker || bundleActive) && (
              <div className={`px-4 pb-4 ${isSticker ? "" : "border-t border-border pt-4"}`}>
                {!isSticker && (
                  <div className="font-bold uppercase text-sm mb-2" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                    Add a Second Sticker Sheet for <WasPrice />${EXTRA_STICKER_SHEET_PRICE}
                  </div>
                )}
                <label
                  htmlFor="sticker-qty"
                  className="block text-[10px] uppercase tracking-wider opacity-80 mb-2"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  Extra Sheets: <WasPrice />${EXTRA_STICKER_SHEET_PRICE} each
                </label>
                <select
                  id="sticker-qty"
                  value={stickerQty}
                  onChange={(e) => setStickerQty(Number(e.target.value))}
                  className="w-full px-4 py-3 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-primary/50 disabled:opacity-50 disabled:cursor-not-allowed"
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

            {/* LIVE TOTAL & SUBMIT BAR */}
            <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase text-muted-foreground tracking-widest" style={{ fontFamily: "'Space Mono', monospace" }}>
                  Total Price
                </div>
                <div className="text-2xl font-bold text-primary" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
                  ${totalPrice}.00
                </div>
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 sm:px-8 py-4 bg-primary text-primary-foreground text-xs tracking-widest uppercase font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                {isSubmitting ? (
                  <span>Processing...</span>
                ) : (
                  <>
                    <CreditCard size={16} /> Submit Order (${totalPrice})
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="text-center py-8 space-y-4">
            <CheckCircle2 size={48} className="text-primary mx-auto" />
            <h2 className="text-2xl font-bold uppercase" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
              Order Queued Successfully!
            </h2>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed" style={{ fontFamily: "'Space Mono', monospace" }}>
              Payment of ${totalPrice}.00 processed.{" "}
              {isSticker
                ? "Your sticker sheet is locked in and heading to the print station!"
                : "Your cards are locked in and heading to the print station!"}
            </p>
            <button
              onClick={() => {
                setSubmitted(false);
                setPhoto(null);
                setHasDuplicate(false);
                setHasHolo(false);
                setHasHolder(false);
                setDupHolo(false);
                setDupHolder(false);
                setDupIsSlab(false);
                setIsSlab(false);
                setBundle(false);
                setStickerQty(0);
              }}
              className="px-6 py-3 border border-border text-xs tracking-widest uppercase hover:text-primary transition-colors mt-4"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Create Another Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

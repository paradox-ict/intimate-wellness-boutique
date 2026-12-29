const ITEMS = [
  "Antibacterial",
  "Cleansing",
  "Moisturising",
  "Tightening",
  "Anti-itching",
  "Odour removal",
  "Lubricating",
  "Herbal formula",
  "Sealed & hygienic",
  "Plain packaging",
  "COD · no advance",
];

export function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    // Bold brand strip directly under the hero, flush against it — same
    // shape as GrabnGear's marquee (solid brand colour, py-3, uppercase
    // tracking-widest, ✦ separators, items duplicated for a seamless loop),
    // in RoseCare's wine gradient instead of GrabnGear's blue.
    // The 30s roll is set inline (slowed from 16s at the owner's request —
    // 16s was too fast): the global --animate-marquee token stays at 38s
    // because the product page's trust strip uses it too.
    <div className="overflow-hidden bg-brand py-3 text-primary-foreground" aria-hidden="true">
      <div
        className="animate-marquee flex w-max gap-8 whitespace-nowrap text-sm font-medium uppercase tracking-widest"
        style={{ animationDuration: "30s" }}
      >
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-8">
            {t}
            <span className="text-primary-foreground/40">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

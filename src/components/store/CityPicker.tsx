import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PROVINCES,
  searchPakistanCities,
  type PakistanCity,
} from "@/lib/pakistan-locations";
import { cn } from "@/lib/utils";

export type CitySelection = {
  city: string;
  province: string;
  /** True when the customer typed a city that is not in the list. */
  custom: boolean;
};

/**
 * Checkout city picker — a real searchable dropdown, not a native
 * datalist (datalist suggestions silently don't appear on many Android
 * browsers, which left customers typing city + province by hand).
 *
 * Tap the field → panel opens with a search box and the city list already
 * visible (big cities first). Every row shows City + Province; tapping a
 * row fills both. "My city is not in the list" switches to a free-text
 * city box + province dropdown so nobody is ever blocked.
 */
export function CityPicker({
  value,
  onChange,
  cityError,
  provinceError,
}: {
  value: CitySelection;
  onChange: (next: CitySelection) => void;
  cityError?: string | undefined;
  provinceError?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => searchPakistanCities(query, 250), [query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      // Focus the search box so typing filters immediately. On mobile the
      // keyboard opens with the list already visible above it.
      const t = setTimeout(() => searchRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    setActive(0);
    listRef.current?.scrollTo({ top: 0 });
  }, [query]);

  const pick = (c: PakistanCity) => {
    onChange({ city: c.city, province: c.province, custom: false });
    setOpen(false);
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const c = results[active];
      if (c) pick(c);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector(`[data-idx="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  return (
    <div className="grid gap-4 sm:grid-cols-[1.35fr_1fr]">
      {/* City */}
      <div className="relative space-y-1.5">
        <Label className="text-sm font-medium">City</Label>
        {value.custom ? (
          <Input
            autoComplete="address-level2"
            value={value.city}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            aria-invalid={!!cityError}
            placeholder="Type your city"
            className="h-12 rounded-xl"
          />
        ) : (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-invalid={!!cityError}
            className={cn(
              "flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-input bg-transparent px-3 text-left text-base shadow-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:text-sm",
              cityError && "border-destructive",
            )}
          >
            <span className={cn("truncate", !value.city && "text-muted-foreground")}>
              {value.city || "Select your city"}
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </button>
        )}

        {open && !value.custom && (
          <>
            {/* Tap-outside catcher — reliable on touch, no blur races. */}
            <button
              type="button"
              aria-label="Close city list"
              className="fixed inset-0 z-30 cursor-default"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <div className="relative border-b border-border">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onSearchKey}
                  placeholder="Search your city…"
                  aria-label="Search your city"
                  className="h-12 w-full bg-transparent pl-10 pr-3 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
                />
              </div>
              <div
                ref={listRef}
                role="listbox"
                aria-label="Cities"
                className="max-h-[min(18rem,42dvh)] overflow-y-auto overscroll-contain"
              >
                {results.length === 0 ? (
                  <p className="px-4 py-5 text-center text-sm text-muted-foreground">
                    No city matches “{query}” — use the option below.
                  </p>
                ) : (
                  results.map((c, i) => {
                    const selected = c.city === value.city && c.province === value.province;
                    return (
                      <button
                        key={`${c.city}-${c.province}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        data-idx={i}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => pick(c)}
                        className={cn(
                          "flex h-12 w-full items-center justify-between gap-3 px-4 text-left",
                          i === active && "bg-secondary/70",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{c.city}</span>
                          {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {c.province}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onChange({ city: "", province: "", custom: true });
                  setOpen(false);
                }}
                className="flex h-12 w-full items-center justify-center border-t border-border bg-muted/60 px-4 text-sm font-semibold text-primary"
              >
                My city is not in the list
              </button>
            </div>
          </>
        )}

        {cityError ? (
          <p className="text-xs font-medium text-destructive">{cityError}</p>
        ) : value.custom ? (
          <button
            type="button"
            onClick={() => onChange({ city: "", province: "", custom: false })}
            className="text-xs font-medium text-primary hover:underline"
          >
            Choose from the list instead
          </button>
        ) : (
          <p className="text-xs text-muted-foreground">Tap and pick — no typing needed</p>
        )}
      </div>

      {/* Province — auto-filled from the picked city, dropdown only when
          the customer typed a city that is not in the list. */}
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">Province</Label>
        {value.custom ? (
          <div className="relative">
            <select
              value={value.province}
              onChange={(e) => onChange({ ...value, province: e.target.value })}
              aria-invalid={!!provinceError}
              aria-label="Province"
              className={cn(
                "h-12 w-full appearance-none rounded-xl border border-input bg-transparent px-3 pr-9 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:text-sm",
                !value.province && "text-muted-foreground",
                provinceError && "border-destructive",
              )}
            >
              <option value="" disabled>
                Select province
              </option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        ) : (
          <div
            aria-live="polite"
            className="flex h-12 w-full items-center truncate rounded-xl border border-border bg-muted/60 px-3 text-base sm:text-sm"
          >
            {value.province ? (
              <span className="truncate font-medium">{value.province}</span>
            ) : (
              <span className="truncate text-muted-foreground">Fills in automatically</span>
            )}
          </div>
        )}
        {provinceError ? (
          <p className="text-xs font-medium text-destructive">{provinceError}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            {value.custom ? "Pick your province" : "From your city — nothing to type"}
          </p>
        )}
      </div>
    </div>
  );
}

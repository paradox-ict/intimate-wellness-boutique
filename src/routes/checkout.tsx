import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Banknote,
  Check,
  ChevronDown,
  Copy,
  ImageUp,
  Loader2,
  Lock,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { QuantityStepper } from "@/components/store/QuantityStepper";
import { CityPicker, type CitySelection } from "@/components/store/CityPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import {
  trackAddPaymentInfo,
  trackBeginCheckout,
  trackCheckoutFailed,
  trackSlipUploaded,
} from "@/lib/analytics";
import { storefrontQuery } from "@/lib/storefront-query";
import { placeOrder } from "@/lib/store.functions";
import { computeTotals, formatPKR, formatPkPhoneDisplay, normalizePkPhone } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { cn, copyText } from "@/lib/utils";
import productImg from "@/assets/product-pack-m.webp";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Secure Checkout — RoseCare" },
      {
        name: "description",
        content:
          "Complete your discreet order. Cash on Delivery or Easypaisa, delivered in plain packaging.",
      },
      { property: "og:title", content: "Secure Checkout — RoseCare" },
      {
        property: "og:description",
        content: "Discreet checkout with Cash on Delivery or Easypaisa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQuery),
  component: CheckoutPage,
});

type Errors = Partial<
  Record<
    "customerName" | "phone" | "email" | "city" | "province" | "address" | "payment",
    string | undefined
  >
>;

function CheckoutPage() {
  const { data } = useSuspenseQuery(storefrontQuery);
  const { line, setQuantity, setBundle, clear } = useCart();
  const navigate = useNavigate();
  const submit = useServerFn(placeOrder);

  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
  });
  const [citySel, setCitySel] = useState<CitySelection>({
    city: "",
    province: "",
    custom: false,
  });
  const [method, setMethod] = useState<"cod" | "easypaisa">("cod");
  const [txnId, setTxnId] = useState("");
  const [sender, setSender] = useState("");
  const [proof, setProof] = useState<{
    base64: string;
    contentType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const bundle = data.bundles.find((b) => b.id === line?.bundleId) ?? null;
  const qty = line?.quantity ?? 1;
  const fees = {
    cod: data.settings.cod_delivery_fee,
    easypaisa: data.settings.easypaisa_delivery_fee,
  };
  const totals = bundle ? computeTotals(bundle, qty, fees, method) : null;

  useEffect(() => {
    if (bundle && totals) {
      trackBeginCheckout(
        {
          item_id: bundle.id,
          item_name: `Herbal Tightening Gel — ${bundle.name} pack`,
          price: bundle.price,
          quantity: qty,
        },
        totals.total,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle?.id]);
  const waNumber = data.settings.support_whatsapp.replace(/\D/g, "").replace(/^0/, "");

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [k]: e.target.value }));
      setErrors((er) => ({ ...er, [k]: undefined }));
    };

  // Phone formats live as the user types: 0300 1234567.
  const setPhone = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, phone: formatPkPhoneDisplay(e.target.value) }));
    setErrors((er) => ({ ...er, phone: undefined }));
  };
  const validatePhone = () => {
    if (form.phone && !normalizePkPhone(form.phone)) {
      setErrors((er) => ({ ...er, phone: "Enter a valid mobile number (03XX XXXXXXX)" }));
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image of your receipt");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("That image is too large");
      return;
    }
    try {
      const c = await compressImage(file);
      // Receipts over 5 MB are rejected server-side — catch it here in plain
      // language instead of failing at submit.
      const bytes = Math.round((c.base64.length * 3) / 4);
      if (bytes > 5 * 1024 * 1024) {
        toast.error("That receipt is too large (over 5 MB) — please use a smaller screenshot.");
        return;
      }
      setProof({ ...c, name: file.name });
      trackSlipUploaded(method);
      setErrors((er) => ({ ...er, payment: undefined }));
    } catch {
      toast.error("Couldn't read that image. Try a screenshot instead.");
    }
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (form.customerName.trim().length < 2) e.customerName = "Please enter your name";
    if (!normalizePkPhone(form.phone)) e.phone = "Enter a valid mobile number (03XX XXXXXXX)";
    // Email is optional — only flag it when something was typed and it
    // doesn't look like an email. Leaving it empty never blocks the order.
    if (form.email.trim() !== "" && !/^\S+@\S+\.\S+$/.test(form.email.trim()))
      e.email = "That email doesn't look right — fix it, or leave it empty";
    if (citySel.city.trim().length < 2)
      e.city = citySel.custom ? "Please type your city" : "Please select your city";
    if (citySel.custom && !citySel.province) e.province = "Please select your province";
    if (form.address.trim().length < 8) e.address = "Please enter your full address";
    // Both methods send money via Easypaisa up front — COD sends the Rs 200
    // confirmation advance, Easypaisa sends the full total — so the payment
    // screenshot/slip is mandatory for both. No slip, no order.
    if (!proof)
      e.payment =
        method === "cod"
          ? "Upload the Easypaisa payment screenshot for the Rs 200 advance — it is required"
          : "Upload your Easypaisa payment screenshot — it is required";
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!bundle) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      // Fixed reason codes only — never the customer's typed values.
      trackCheckoutFailed(
        e.payment ? "slip_missing" : e.phone ? "invalid_phone" : "validation",
        method,
      );
      toast.error("Please check the highlighted fields");
      const firstBad = document.querySelector<HTMLElement>("[aria-invalid='true']");
      firstBad?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (
        firstBad instanceof HTMLInputElement ||
        firstBad instanceof HTMLTextAreaElement ||
        firstBad instanceof HTMLButtonElement ||
        firstBad instanceof HTMLSelectElement
      )
        firstBad.focus({ preventScroll: true });
      return;
    }
    setSubmitting(true);
    try {
      const res = await submit({
        data: {
          bundleId: bundle.id,
          quantity: qty,
          ...form,
          email: form.email.trim(),
          city: `${citySel.city.trim()}, ${citySel.province}`,
          paymentMethod: method,
          txnId,
          senderNumber: sender,
          proof: proof ? { base64: proof.base64, contentType: proof.contentType } : undefined,
        },
      });
      if (!res.ok) {
        trackCheckoutFailed("server_rejected", method);
        toast.error(res.error);
        return;
      }
      // The success page's breakdown (advance now / balance on delivery)
      // comes from the same totals shown here — the server is the source of
      // truth for the charge, these are display only. freeDelivery tells
      // the success page the advance came off the pack price.
      sessionStorage.setItem(
        "sukoon-last-order",
        JSON.stringify({
          ...res,
          advanceDue: totals.advanceDue,
          balanceDue: totals.balanceDue,
          freeDelivery: bundle.free_delivery,
        }),
      );
      clear();
      // Order number in the URL so the success page shows it even after a
      // refresh or when the link is shared — the phone rides along too, so
      // a fresh load can fetch the full breakdown when sessionStorage is
      // empty (same pattern as the track deep-link).
      navigate({ to: "/order-success", search: { order: res.orderNumber, phone: res.phone } });
    } catch (err) {
      trackCheckoutFailed("network_error", method);
      console.error(err);
      toast.error("Something went wrong. Please check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (v: string) => {
    const ok = await copyText(v.replace(/\s/g, ""));
    toast.success(ok ? "Copied" : "Couldn't copy — long-press to copy it manually");
  };

  if (!bundle || !totals) {
    return (
      <StoreShell>
        <div className="mx-auto flex max-w-md flex-col items-center px-5 py-28 text-center">
          <h1 className="text-4xl font-light">Your bag is empty</h1>
          <p className="mt-3 text-muted-foreground">Choose a pack to continue to checkout.</p>
          <div className="mt-8 grid w-full gap-3">
            {data.bundles.map((b) => (
              <Button
                key={b.id}
                variant="line"
                size="xl"
                className="justify-between"
                onClick={() => setBundle(b.id)}
              >
                <span>
                  {b.name} · {b.pieces} pc
                </span>
                <span className="font-semibold">{formatPKR(b.price)}</span>
              </Button>
            ))}
          </div>
        </div>
      </StoreShell>
    );
  }

  const summary = (
    <div className="space-y-5">
      <div className="flex gap-4">
        <img src={productImg} alt="" width={720} height={720} loading="lazy" decoding="async" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight">Herbal Tightening Gel</p>
          <p className="text-sm text-muted-foreground">
            {bundle.name} · {bundle.pieces} applicator{bundle.pieces > 1 ? "s" : ""}
          </p>
          <div className="mt-2">
            <QuantityStepper value={qty} onChange={setQuantity} />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {data.bundles.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBundle(b.id)}
            className={cn(
              "min-h-12 rounded-xl border px-2 py-2 text-center text-xs transition-colors",
              b.id === bundle.id
                ? "border-primary bg-secondary/60 font-semibold"
                : "border-border hover:border-primary/40",
            )}
          >
            {b.name}
            <span className="block text-muted-foreground">{formatPKR(b.price)}</span>
          </button>
        ))}
      </div>
      <dl className="space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatPKR(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Delivery</dt>
          <dd className="tabular-nums">
            {totals.delivery === 0 ? (
              <span className="font-semibold text-sage">Free</span>
            ) : (
              formatPKR(totals.delivery)
            )}
          </dd>
        </div>
        <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold">
          <dt>Total</dt>
          <dd className="font-display tabular-nums">{formatPKR(totals.total)}</dd>
        </div>
        {method === "cod" && (
          <>
            <div className="flex justify-between gap-3 text-sm">
              <dt className="min-w-0 text-muted-foreground">
                Pay now (Easypaisa advance{bundle.free_delivery ? " · off pack price" : ""})
              </dt>
              <dd className="shrink-0 whitespace-nowrap font-semibold tabular-nums">
                {formatPKR(totals.advanceDue)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-sm">
              <dt className="min-w-0 text-muted-foreground">Pay on delivery</dt>
              <dd className="shrink-0 whitespace-nowrap font-semibold tabular-nums">
                {formatPKR(totals.balanceDue)}
              </dd>
            </div>
          </>
        )}
      </dl>
      <div className="space-y-2 rounded-2xl bg-muted p-4 text-xs text-muted-foreground">
        <p className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-primary" />
          Plain, unbranded packaging
        </p>
        <p className="flex items-center gap-2">
          <Truck className="h-3.5 w-3.5 text-primary" />
          2–4 working days nationwide
        </p>
        <p className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          CE & ISO 9001 certified
        </p>
      </div>
    </div>
  );

  return (
    <StoreShell>
      <div className="bg-blush">
        <form
          onSubmit={onSubmit}
          noValidate
          data-clarity-mask="true"
          data-ph-mask
          className="mx-auto grid max-w-6xl gap-8 px-5 pb-32 pt-8 md:grid-cols-[1.3fr_1fr] md:px-8 md:pb-20 md:pt-12"
        >
          <div className="space-y-6">
            <div>
              <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
                ← Continue shopping
              </Link>
              <h1 className="mt-3 text-4xl font-light sm:text-5xl">Checkout</h1>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Lock className="h-3.5 w-3.5" />
                Your details are private and used only for delivery.
              </p>
            </div>

            {/* Mobile summary */}
            <div className="rounded-3xl border border-border/70 bg-card shadow-card md:hidden">
              <button
                type="button"
                onClick={() => setSummaryOpen((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-4"
                aria-expanded={summaryOpen}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  Order summary{" "}
                  <ChevronDown
                    className={cn("h-4 w-4 transition-transform", summaryOpen && "rotate-180")}
                  />
                </span>
                <span className="font-display text-lg">{formatPKR(totals.total)}</span>
              </button>
              <div
                className={cn(
                  "grid transition-all duration-500",
                  summaryOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="px-5 pb-5">{summary}</div>
                </div>
              </div>
            </div>

            <fieldset className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-7">
              <legend className="sr-only">Delivery details</legend>
              <StepTitle n={1} title="Delivery details" />
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Field label="Full name" error={errors.customerName} className="sm:col-span-2">
                  <Input
                    autoComplete="name"
                    value={form.customerName}
                    onChange={set("customerName")}
                    aria-invalid={!!errors.customerName}
                    placeholder="e.g. Ayesha Khan"
                    className="h-12 rounded-xl"
                  />
                </Field>
                <Field
                  label="Mobile number"
                  error={errors.phone}
                  hint="Rider will call this number"
                  className="sm:col-span-2"
                >
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={setPhone}
                    onBlur={validatePhone}
                    aria-invalid={!!errors.phone}
                    placeholder="03XX XXXXXXX"
                    maxLength={12}
                    pattern="03[0-9]{2} [0-9]{7}"
                    className="h-12 rounded-xl"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <CityPicker
                    value={citySel}
                    onChange={(next) => {
                      setCitySel(next);
                      setErrors((er) => ({ ...er, city: undefined, province: undefined }));
                    }}
                    cityError={errors.city}
                    provinceError={errors.province}
                  />
                </div>
                <Field label="Full address" error={errors.address} className="sm:col-span-2">
                  <Textarea
                    autoComplete="street-address"
                    value={form.address}
                    onChange={set("address")}
                    aria-invalid={!!errors.address}
                    placeholder="House #, street, area, nearby landmark"
                    className="min-h-24 rounded-xl"
                  />
                </Field>
                <Field label="Delivery note (optional)" className="sm:col-span-2">
                  <Input
                    value={form.notes}
                    onChange={set("notes")}
                    placeholder="e.g. Call before delivery"
                    className="h-12 rounded-xl"
                  />
                </Field>
                <Field
                  label="Email (optional)"
                  error={errors.email}
                  hint="For your receipt and tracking updates — your order works without it too"
                  className="sm:col-span-2"
                >
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={set("email")}
                    aria-invalid={!!errors.email}
                    placeholder="you@example.com"
                    className="h-12 rounded-xl"
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-7">
              <legend className="sr-only">Payment</legend>
              <StepTitle n={2} title="Payment method" />
              <div role="radiogroup" className="mt-6 grid gap-3 sm:grid-cols-2">
                <PayOption
                  active={method === "cod"}
                  onClick={() => { setMethod("cod"); trackAddPaymentInfo("cod", totals?.total ?? 0); }}
                  icon={<Banknote className="h-5 w-5" />}
                  title="Cash on Delivery"
                  text="Rs 200 advance via Easypaisa, rest on delivery"
                />
                <PayOption
                  active={method === "easypaisa"}
                  onClick={() => { setMethod("easypaisa"); trackAddPaymentInfo("easypaisa", totals?.total ?? 0); }}
                  icon={<img src="/images/easypaisa-mark.webp" alt="" width={96} height={96} decoding="async" className="h-8 w-8" />}
                  // The real Easypaisa mark carries its own colours (dark
                  // navy + green), so it sits on a white chip in both
                  // states instead of the rose/muted icon chip.
                  chipClassName="border border-border/60 bg-white"
                  title="Easypaisa"
                  text="Pay in full now, we verify & ship"
                />
              </div>

              {/* Why we ask for money up front — a real explanation card, not
                  fine print. COD always needs a Rs 200 Easypaisa advance to
                  confirm; on a free-delivery pack it comes off the pack
                  price, on other packs it IS the delivery charge. */}
              <div className="mt-6 rounded-2xl border-2 border-primary/25 bg-secondary/50 p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
                  {method === "cod" ? "About the Rs 200 advance" : "About paying in full now"}
                </p>
                {method === "cod" ? (
                  bundle.free_delivery ? (
                    <div className="mt-2 space-y-1.5 text-sm leading-relaxed">
                      <p>
                        Delivery is <strong>free</strong> on the {bundle.name} pack — so the{" "}
                        {formatPKR(totals.advanceDue)} advance{" "}
                        <strong>comes off your pack price</strong>. It is not an extra charge:
                        your total stays {formatPKR(totals.total)}.
                      </p>
                      <p>
                        Send {formatPKR(totals.advanceDue)} now via Easypaisa to confirm your
                        order. Your order is confirmed only after we verify the advance — then
                        you pay {formatPKR(totals.balanceDue)} in cash when your parcel
                        arrives.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-1.5 text-sm leading-relaxed">
                      <p>
                        The {formatPKR(totals.advanceDue)} <strong>is your delivery charge</strong>{" "}
                        — not an extra fee. Send it now via Easypaisa to confirm your order.
                      </p>
                      <p>
                        Your order is confirmed only after we verify the advance — then you
                        pay only the product price, {formatPKR(totals.balanceDue)}, in cash
                        when your parcel arrives.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="mt-2 space-y-1.5 text-sm leading-relaxed">
                    <p>
                      You pay the full total now via Easypaisa — {formatPKR(totals.total)}
                      {bundle.free_delivery
                        ? " (product price only — delivery is free on this pack)"
                        : " (product price + Rs 200 delivery)"}{" "}
                      — and nothing on delivery.
                    </p>
                    <p>
                      We verify your payment and confirm your order, usually within a few
                      hours.
                    </p>
                  </div>
                )}
              </div>

              {/* Both methods send money via Easypaisa up front — COD sends the
                  Rs 200 confirmation advance, Easypaisa sends the full total —
                  so the payment panel shows for both, with the amount due now. */}
              <div className="mt-6">
                  <div className="space-y-5 rounded-2xl border border-dashed border-primary/30 bg-secondary/40 p-5">
                    <img src="/images/easypaisa-logo.webp" alt="Easypaisa" width={360} height={100} decoding="async" className="h-6 w-auto" />
                    <ol className="space-y-2 text-sm">
                      <li>
                        <span className="font-semibold">1.</span> Open Easypaisa and send{" "}
                        <span className="font-semibold text-primary">
                          {formatPKR(totals.advanceDue)}
                        </span>{" "}
                        to:
                      </li>
                    </ol>
                    {method === "cod" && (
                      <p className="rounded-xl bg-card p-3 text-sm text-muted-foreground">
                        {bundle.free_delivery ? (
                          <>
                            Delivery is free on this pack — the{" "}
                            {formatPKR(totals.advanceDue)} advance comes off your pack price.
                            You&apos;ll pay {formatPKR(totals.balanceDue)} in cash when your
                            parcel arrives.
                          </>
                        ) : (
                          <>
                            This {formatPKR(totals.advanceDue)} is the delivery charge — it
                            confirms your order. You&apos;ll pay only the product price (
                            {formatPKR(totals.balanceDue)}) in cash when your parcel arrives.
                          </>
                        )}
                      </p>
                    )}
                    <div className="grid gap-2 rounded-2xl bg-card p-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Account number</p>
                        <button
                          type="button"
                          onClick={() => copy(data.settings.easypaisa_number)}
                          className="mt-0.5 flex items-center gap-2 font-display text-xl tabular-nums hover:text-primary"
                        >
                          {data.settings.easypaisa_number} <Copy className="h-4 w-4" />
                        </button>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Account title</p>
                        <p className="mt-0.5 font-medium">{data.settings.easypaisa_account_name}</p>
                      </div>
                    </div>
                    <p className="text-sm">
                      <span className="font-semibold">2.</span> Enter the transaction ID and/or
                      upload your payment screenshot (required):
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Transaction ID (TID)">
                        <Input
                          value={txnId}
                          onChange={(e) => {
                            setTxnId(e.target.value);
                            setErrors((er) => ({ ...er, payment: undefined }));
                          }}
                          aria-invalid={!!errors.payment}
                          placeholder="e.g. 3456789012"
                          className="h-12 rounded-xl"
                        />
                      </Field>
                      <Field label="Sent from number (optional)">
                        <Input
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={sender}
                          onChange={(e) => setSender(formatPkPhoneDisplay(e.target.value))}
                          placeholder="03XX XXXXXXX"
                          maxLength={12}
                          className="h-12 rounded-xl"
                        />
                      </Field>
                    </div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onFile(e.target.files?.[0])}
                    />
                    {proof ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 animate-pop">
                        <img
                          src={proof.previewUrl}
                          alt="Receipt preview"
                          className="h-16 w-16 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-sm font-medium">
                            <Check className="h-4 w-4 text-sage" />
                            Receipt attached
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{proof.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setProof(null)}
                          className="grid h-9 w-9 place-items-center rounded-full hover:bg-secondary"
                          aria-label="Remove receipt"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card px-4 py-6 text-sm transition-all hover:border-primary/50 hover:bg-secondary/40"
                      >
                        <ImageUp className="h-6 w-6 text-primary" />
                        <span className="font-medium">Upload payment screenshot *</span>
                        <span className="text-xs text-muted-foreground">
                          Required · JPG, PNG or WEBP · we'll verify it within a few hours
                        </span>
                      </button>
                    )}
                    {errors.payment && (
                      <p className="text-sm font-medium text-destructive" aria-invalid="true">
                        {errors.payment}
                      </p>
                    )}
                  </div>
              </div>
            </fieldset>

            <fieldset className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-7">
              <legend className="sr-only">Review your order</legend>
              <StepTitle n={3} title="Review your order" />
              <div className="mt-6 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Your pack</span>
                  <span className="text-right font-medium">
                    {bundle?.name} × {qty} ({totals?.pieces} applicator
                    {totals?.pieces === 1 ? "" : "s"})
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-right font-medium">
                    {formatPKR(totals?.subtotal ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">
                    Delivery {method === "cod" ? "(COD)" : "(Easypaisa)"}
                  </span>
                  <span className="text-right font-medium">
                    {totals?.delivery === 0 ? "Free" : formatPKR(totals?.delivery ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-t border-border pt-3 text-base">
                  <span className="font-medium">Order total</span>
                  <span className="font-display text-xl">{formatPKR(totals?.total ?? 0)}</span>
                </div>
                {method === "cod" ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <span className="min-w-0 text-muted-foreground">
                        Pay now (Easypaisa advance
                        {bundle.free_delivery ? " · off pack price" : ""})
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-right font-semibold text-primary">
                        {formatPKR(totals?.advanceDue ?? 0)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="min-w-0 text-muted-foreground">Pay on delivery (cash)</span>
                      <span className="shrink-0 whitespace-nowrap text-right font-semibold">
                        {formatPKR(totals?.balanceDue ?? 0)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between gap-4">
                    <span className="min-w-0 text-muted-foreground">Total to pay now</span>
                    <span className="shrink-0 whitespace-nowrap text-right font-semibold text-primary">
                      {formatPKR(totals?.total ?? 0)}
                    </span>
                  </div>
                )}
                <p className="pt-2 text-muted-foreground">
                  {method === "cod" ? (
                    bundle.free_delivery ? (
                      <>
                        Send the Rs 200 advance now via Easypaisa to confirm your order — it
                        comes off your pack price (delivery is free). Pay the remaining{" "}
                        {formatPKR(totals?.balanceDue ?? 0)} in cash when your parcel arrives.
                        We&apos;ll call to confirm before dispatch.
                      </>
                    ) : (
                      "Send the Rs 200 advance now via Easypaisa to confirm your order. Pay only the product price in cash when your parcel arrives. We'll call to confirm before dispatch."
                    )
                  ) : (
                    "You've sent the full total by Easypaisa — we'll verify your payment and confirm your order shortly."
                  )}
                </p>
                <p className="text-muted-foreground">
                  Need help with your order?{" "}
                  <a
                    href={`https://wa.me/92${waNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    Message us on WhatsApp
                  </a>
                </p>
              </div>
            </fieldset>

            <div className="hidden md:block">
              <Button
                type="submit"
                variant="hero"
                size="xl"
                className="w-full"
                disabled={submitting || !data.settings.in_stock}
              >
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Placing order…
                  </>
                ) : (
                  method === "cod"
                    ? `Place order · Pay ${formatPKR(totals.advanceDue)} now`
                    : `Place order · ${formatPKR(totals.total)}`
                )}
              </Button>
            </div>
          </div>

          <aside className="hidden md:block">
            <div className="sticky top-28 rounded-3xl border border-border/70 bg-card p-7 shadow-card">
              <h2 className="mb-5 text-2xl font-light">Order summary</h2>
              {summary}
            </div>
          </aside>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:hidden">
            <Button
              type="submit"
              variant="hero"
              size="xl"
              className="w-full"
              disabled={submitting || !data.settings.in_stock}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Placing order…
                </>
              ) : (
                method === "cod"
                    ? `Place order · Pay ${formatPKR(totals.advanceDue)} now`
                    : `Place order · ${formatPKR(totals.total)}`
              )}
            </Button>
          </div>
        </form>
      </div>
    </StoreShell>
  );
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-sm font-bold text-primary-foreground">
        {n}
      </span>
      <h2 className="text-2xl font-light">{title}</h2>
    </div>
  );
}

function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  className?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function PayOption({
  active,
  onClick,
  icon,
  chipClassName,
  title,
  text,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  // Optional override for the icon chip — brand marks with their own
  // colours (e.g. the Easypaisa mark) need a white chip, not the
  // rose/muted one.
  chipClassName?: string;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex h-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors duration-200",
        active
          ? "border-primary bg-secondary/50 shadow-soft"
          : "border-border hover:border-primary/40",
      )}
    >
      <span
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors",
          chipClassName ??
            (active ? "bg-brand text-primary-foreground" : "bg-muted text-foreground"),
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      <span
        className={cn(
          "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2",
          active ? "border-primary bg-primary text-primary-foreground" : "border-border",
        )}
      >
        {active && <Check className="h-3 w-3" />}
      </span>
    </button>
  );
}

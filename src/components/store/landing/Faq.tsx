import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "./SectionHeading";

export const FAQS = [
  {
    q: "Will anyone know what I ordered?",
    a: "No. Your order ships in a plain, unbranded box with a neutral sender name. The product name never appears on the parcel, the courier slip or any SMS.",
  },
  {
    q: "How do I use the applicator?",
    a: "Wash your hands, open the sealed pouch, remove the cap, gently insert the tip while lying down and press the plunger slowly. Rest for 10–15 minutes, then discard the applicator — har applicator sirf ek dafa use hota hai, yehi is ki safai aur hygiene hai.",
  },
  {
    q: "How often should I use it?",
    a: "One applicator every 2–3 days, or as directed on the leaflet. Single pack mein 1 applicator (1 use), Double mein 2 (about 4–6 days) aur Trio mein 3 (about 6–9 days) hotay hain.",
  },
  {
    q: "Is it safe? What is it made of?",
    a: "It is a herbal formulation in sealed, hygienic applicators, with a leaflet in every pack — read it before use. Do not use during menstruation or pregnancy, and stop if you notice irritation. If you have a medical condition, please consult your doctor first.",
  },
  {
    q: "How does Easypaisa payment work?",
    a: "At checkout choose Easypaisa and send the full total — product price plus Rs 200 delivery (delivery is free on the Double and Trio packs, so you pay just the pack price) — to our Easypaisa account, then enter your transaction ID and/or upload the receipt screenshot. We verify and confirm your order, usually within a few hours.",
  },
  {
    q: "Can I pay on delivery?",
    a: "Yes. Cash on Delivery is available all over Pakistan with no advance at all — you pay the full total (pack price plus Rs 200 delivery, or just the pack price on free-delivery packs) in cash when your parcel arrives. We call to confirm your order before dispatch.",
  },
  {
    q: "Is delivery really free on Trio?",
    a: "Yes — the Trio pack ships free, with no delivery charge at all. On Cash on Delivery you pay Rs 2,750 in cash when your parcel arrives, with no advance. The Double pack also ships free.",
  },
  {
    q: "How long does delivery take?",
    a: "Usually 2–4 working days across Pakistan. You can check progress anytime on the Track order page.",
  },
  {
    q: "What if it does not suit me, or I have a problem with my order?",
    a: "Stop using it if you notice irritation and consult a doctor. For any order problem — damaged parcel, wrong item, delivery issue — WhatsApp par message kar dein (0302 5279825), hum masla hal karne ki poori koshish karenge. Hygiene ki wajah se khula hua applicator wapas nahi ho sakta.",
  },
  {
    q: "How do I track my order?",
    a: "Use the Track order page with your order number (e.g. SK-1A2B3C) and the mobile number you used at checkout.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 bg-blush px-5 py-20 md:px-8 md:py-20">
      <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-[1fr_1.4fr]">
        <div className="md:sticky md:top-28 md:self-start">
          <SectionHeading
            align="left"
            eyebrow="Questions"
            title={
              <>
                Asked <em className="text-brand">quietly</em>, answered honestly
              </>
            }
            intro="Anything else on your mind? Message us — a woman from our team will reply."
          />
        </div>
        <Reveal>
          <Accordion type="single" collapsible className="space-y-3">
            {FAQS.map((f, i) => (
              <AccordionItem
                key={f.q}
                value={`f${i}`}
                className="rounded-2xl border border-border/70 bg-card px-5 shadow-card data-[state=open]:shadow-soft"
              >
                <AccordionTrigger className="py-5 text-left font-display text-lg font-normal hover:no-underline">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}

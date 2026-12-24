import { useEffect, useRef } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Leaf, Lock, MapPin, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storefrontQuery } from "@/lib/storefront-query";
import { formatPKR } from "@/lib/format";

export function Hero() {
  const { data } = useSuspenseQuery(storefrontQuery);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const from = Math.min(...data.bundles.map((b) => b.price));

  // Keep the film playing only while it is on screen: pause when scrolled
  // past (a playing video under the rest of the page is pure GPU/battery
  // cost on budget phones and makes scrolling feel choppy), resume when it
  // comes back. Autoplay can be slow to start in low-power browsers, so
  // nudge play() a few times until it is actually rolling.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let onScreen = true;
    let tries = 0;
    const nudge = () => {
      if (onScreen && !document.hidden && v.paused && tries < 6) {
        tries += 1;
        void v.play().catch(() => undefined);
      }
    };
    const id = window.setInterval(nudge, 1200);
    const onVis = () => {
      if (document.hidden) v.pause();
      else nudge();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) nudge();
        else v.pause();
      },
      { threshold: 0.05 },
    );
    io.observe(v);
    document.addEventListener("visibilitychange", onVis);
    nudge();
    return () => {
      window.clearInterval(id);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    // Full-bleed hero, same frame as GrabnGear: edge to edge, no max-width
    // container on the section, heights exactly 480 / 520 / 680px. The
    // product film is the background; the copy sits on the left over a
    // wine-tinted scrim. The old rounded video card (with its own overlay
    // headline + Shop Now pill) is gone — its CTA now lives in the main
    // Shop Now button, with the starting price beside it.
    <section className="relative h-[480px] overflow-hidden bg-[#e9d6ce] sm:h-[520px] lg:h-[680px]">
      {/* Product film as the full-bleed background. The film is vertical
          (9:16), so object-cover crops it to a wide slice — the focal point
          sits low (68-80%) so the product sachets in the lower half of the
          frame stay in view instead of the title card at the top. */}
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover object-[50%_80%] sm:object-[50%_68%]"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/videos/hero-video-poster.jpg"
        aria-label="RoseCare herbal tightening gel — product film"
      >
        <source
          src="/videos/hero-video-m.webm"
          type="video/webm"
          media="(max-width: 860px)"
        />
        <source src="/videos/hero-video-m.mp4" type="video/mp4" media="(max-width: 860px)" />
        <source src="/videos/hero-video.webm" type="video/webm" />
        <source src="/videos/hero-video.mp4" type="video/mp4" />
      </video>
      {/* Wine-tinted scrim, dark on the left where the copy sits and fading
          to almost clear on the right so the product stays bright. A light
          bottom wash keeps the trust badges readable. */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#2e081a]/85 via-[#2e081a]/45 to-[#2e081a]/10" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#2e081a]/35 to-transparent" />

      {/* Copy, overlaid on the left like GrabnGear's. No entrance fade on
          the copy: the staggered fade-up left the headline, CTAs and trust
          badges invisible on first paint — everything renders immediately,
          the video and marquee still animate. */}
      {/* PERF: the pills/cards below used to have backdrop-blur, but a blur
          over a PLAYING video forces a low-end phone GPU to re-sample the
          video backdrop every frame for each blurred element — that is the
          main cause of the lag on budget phones. The blur is replaced by a
          slightly more opaque translucent fill (bg-white/15), which keeps
          the same frosted-glass look without the per-frame cost. No
          animation is removed: the fade-up entrance, the video and the
          marquee all keep running exactly as before. */}
      <div className="relative mx-auto flex h-full max-w-7xl items-center px-5 md:px-8">
        <div className="max-w-xl py-4">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-white/90">
            <Leaf className="h-4 w-4 text-[#f7e3b5]" /> Herbal intimate care
          </p>
          <h1 className="mt-5 text-[2rem] font-light leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            Calm care for
            <br />
            <em className="font-normal text-[#f7e3b5]">everyday confidence</em> —
            <br />
            quietly.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/85 sm:text-lg">
            A gentle, herbal tightening gel in a single-use applicator. Cleanses, moisturises and
            restores comfort — delivered in a plain box no one will question.
          </p>
          <div className="mt-5 flex flex-nowrap items-center gap-2.5 sm:gap-3">
            {/* Shop Now carries the starting price beside it (champagne, as
                in the old video overlay) so the price stays visible. */}
            <Button
              variant="hero"
              size="xl"
              asChild
              className="h-12 min-w-0 flex-[1.3] whitespace-nowrap px-2 text-[13px] sm:h-14 sm:flex-none sm:px-8 sm:text-base"
            >
              <Link to="/product" hash="buy">
                <span>Shop now</span>
                <span aria-hidden className="h-5 w-px bg-white/35" />
                <span className="font-bold tracking-wide text-[#f7e3b5]">
                  {Number.isFinite(from) ? formatPKR(from) : "Rs 4,999"}
                </span>
              </Link>
            </Button>
            <Button
              variant="line"
              size="xl"
              asChild
              className="h-12 min-w-0 flex-1 whitespace-nowrap border-white/30 bg-white/15 px-2 text-[13px] text-white hover:border-white/50 hover:bg-white/20 hover:text-white sm:h-14 sm:flex-none sm:px-8 sm:text-base"
            >
              <a href="#how-to-use">How it works</a>
            </Button>
          </div>
          <ul className="mt-6 grid max-w-md grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] font-medium text-white sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:gap-x-5">
            {[
              { icon: Lock, label: "Discreet packaging" },
              { icon: Truck, label: "Cash on Delivery" },
              { icon: ShieldCheck, label: "CE · ISO 9001" },
              { icon: MapPin, label: "All over Pakistan" },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-1.5 whitespace-nowrap">
                <Icon className="h-4 w-4 shrink-0 text-[#f7e3b5]" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

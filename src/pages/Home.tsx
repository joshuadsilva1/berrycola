import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Truck, ShieldCheck, RotateCcw } from "lucide-react";
import PaperCharm from "../components/PaperCharm";
import { getCategoryIconComponent } from "../components/CategoryShapes";
import ProductCard from "../components/ProductCard";
import ReviewsSection from "../components/ReviewsSection";
import Reveal from "../components/Reveal";
import Marquee from "../components/Marquee";
import StatCounter from "../components/StatCounter";
import NewsletterForm from "../components/NewsletterForm";
import { useProducts } from "../hooks/useCatalog";
import { fetchCategories, fetchStorefront, type StorefrontSettings } from "../lib/api";

import skullDiceCharm from "../assets/charizard charm new.webp";
import gachaPouch from "../assets/gacha pouch.webp";
import batmanFairyCharm from "../assets/batman and batfairy.webp";
import lipbalmCharm from "../assets/lip bam charm.webp";
import batmanCharm from "../assets/fairy.webp";
const heroCharms = [
  {
    image: gachaPouch,
    to: "/product/test",
    style: "top-[18%] left-[-6%] md:top-[12%] md:left-[6%]",
    size: 430,
    float: 4.5,
    tilt: -7,
  },
  {
    image: batmanFairyCharm,
    to: "/product/batfairy-atoid-tin",
    style: "top-[45%] left-1/2 -translate-x-1/2 md:translate-x-0 md:top-[62%] md:left-[3%]",
    size: 450,
    float: 5.5,
    tilt: 5,
  },
  {
    image: lipbalmCharm,
    to: "/product/altoid-tins-pt-1",
    style: "top-[18%] right-[-6%] md:top-[14%] md:right-[7%]",
    size: 400,
    float: 6,
    tilt: 6,
  },
  {
    image: batmanCharm,
    to: "/product/test1",
    style: "hidden md:block md:top-[64%] md:right-[9%]",
    size: 310,
    float: 5,
    tilt: -4,
  },
];

const categoryCopy: Record<string, string> = {
  "Bag Charms": "Clip-on characters for your everyday carry.",
  "Charm Tins": "Pocket-sized cases for your collection.",
};

export default function Home() {
  const { data: products, loading: productsLoading } = useProducts();
  const [storefront, setStorefront] = useState<StorefrontSettings | null>(null);
  const [catalogCategories, setCatalogCategories] = useState<string[]>([]);

  useEffect(() => {
    fetchStorefront().then(setStorefront).catch(console.error);
    fetchCategories().then(setCatalogCategories).catch(console.error);
  }, []);

  const homeCategories = useMemo(() => {
    if (storefront && storefront.trendingCategories.length > 0) {
      return storefront.trendingCategories;
    }
    return catalogCategories;
  }, [storefront, catalogCategories]);

  const bestsellers = useMemo(() => {
    const all = products ?? [];
    const allowedSet = new Set(homeCategories);
    const inAllowed = all.filter((p) => allowedSet.has(p.category));
    const pool = inAllowed.length > 0 ? inAllowed : all;
    const tagged = pool.filter((p) => p.badge === "Bestseller");
    const rest = pool.filter((p) => p.badge !== "Bestseller");
    return [...tagged, ...rest].slice(0, 4);
  }, [products, homeCategories]);

  return (
    <div>
<section className="relative flex min-h-[72svh] flex-col justify-between overflow-hidden pt-24 pb-10 sm:min-h-[85svh] md:min-h-screen md:flex-row md:items-center md:py-0">
  <div
    className="absolute inset-0 -z-10"
    style={{ background: "radial-gradient(circle at 50% 20%, #fbe9e4 0%, #fffffe 55%)" }}
  />
  {heroCharms.map((c, i) => (
    <motion.div
      key={i}
      className={`pointer-events-auto z-20 absolute origin-center scale-300 md:scale-100 ${c.style}`}
      animate={{ y: [0, -18, 0], rotate: [0, 6, 0] }}
      transition={{ duration: c.float, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}
    >
      <Link
        to={c.to}
        aria-label="View product"
        className="block cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <PaperCharm image={c.image} size={c.size} tilt={c.tilt} className="home-hero-charm" />
      </Link>
    </motion.div>
  ))}

  {/* Spacer on mobile so charms sit nicely above the buttons, then buttons sit right at the bottom with no dead white space */}
  <div className="relative z-30 mt-auto mx-auto w-full max-w-4xl px-5 text-center sm:px-6 md:my-auto">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.7 }}
      className="mx-auto grid max-w-[340px] grid-cols-2 items-center justify-center gap-3 sm:flex sm:max-w-none sm:flex-wrap sm:gap-4"
    >
      <Link
        to="/shop"
        data-ripple
        data-ripple-tone="red"
        className="group inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 border-[#1e1a18] bg-cola-red px-3 py-3 text-xs font-semibold tracking-wide text-[#fbf5e9] shadow-[0_4px_0_#1e1a18] transition-all hover:bg-[#b81d1d] hover:text-[#fbf5e9] active:translate-y-0.5 sm:gap-2 sm:px-8 sm:py-3.5 sm:text-base"
      >
        Shop the Drop <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
      </Link>
      <Link
        to="/about"
        data-ripple
        data-ripple-tone="cream"
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 border-[#1e1a18] bg-[#fbf5e9] px-3 py-3 text-xs font-semibold tracking-wide text-espresso shadow-[0_4px_0_#1e1a18] transition-all hover:text-[#fbf5e9] active:translate-y-0.5 sm:gap-2 sm:px-8 sm:py-3.5 sm:text-base"
      >
        Our Story
      </Link>
    </motion.div>
  </div>
</section>



      {/* BESTSELLERS */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 py-24">
        <Reveal className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-cola-red font-semibold mb-2">Fan Favorites</p>
            <h2 className="font-display text-3xl sm:text-4xl text-espresso">Bestselling Charms</h2>
          </div>
          <Link to="/shop" className="px-4 py-2 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-xs font-semibold uppercase  text-espresso hover:text-cola-red flex items-center gap-1.5 transition-all">
            View all <ArrowRight size={14} />
          </Link>
        </Reveal>
        {productsLoading ? (
          <p className="text-espresso/50 text-sm py-8">Loading bestselling charms…</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {bestsellers.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* DYNAMIC CATEGORIES */}
      {homeCategories.length > 0 && (
        <section className="bg-[#f7f0ec] border-y-2 border-[#1e1a18]/15 py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal className="text-center mb-12">
              <p className="text-xs uppercase tracking-[0.25em] text-cola-red font-semibold mb-2">Explore</p>
              <h2 className="font-display text-3xl sm:text-4xl text-espresso">Shop by Category</h2>
            </Reveal>
            <div className="flex flex-wrap justify-center gap-6">
              {homeCategories.map((cat, i) => {
  const coverValue = storefront?.categoryImages?.[cat];
  const Icon = getCategoryIconComponent(coverValue);
  const copy = categoryCopy[cat] || `Explore our latest collection of ${cat}.`;

  return (
    <Reveal key={cat} delay={i * 0.08} className="w-full sm:w-64 md:w-72">
  <Link
    to={`/shop?category=${encodeURIComponent(cat)}`}
    className="group flex flex-col items-center justify-center text-center p-4 transition-transform duration-150"
  >
    {coverValue && (
      <motion.div
        className="flex justify-center mb-4"
        whileHover={{ scale: 1.06, rotate: -3 }}
        transition={{ type: "spring", stiffness: 260 }}
      >
        {Icon ? (
          <div className="w-34 h-34 rounded-full bg-white border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] flex items-center justify-center text-espresso group-hover:text-cola-red transition-colors duration-150">
            <Icon size={36} />
          </div>
        ) : (
          <div className="w-44 h-44 rounded-full bg-white border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] flex items-center justify-center overflow-hidden">
            <img
              src={coverValue}
              alt={cat}
              className="h-full w-full scale-[1.18] object-cover"
            />
          </div>
        )}
      </motion.div>
    )}
    <h3 className="font-display text-xl text-espresso group-hover:text-cola-red transition-colors duration-150">
      {cat}
    </h3>
    <p className="text-sm text-espresso/60 mt-1.5">
      {copy}
    </p>
  </Link>
</Reveal>
  );
})}
            </div>
          </div>
        </section>
      )}

      {/* VERIFIED BUYER REVIEWS SHOWCASE */}
      {storefront?.reviewSectionEnabled !== false && <ReviewsSection />}

      {/* BRAND STORY / STATS */}
      <section className="relative bg-espresso border-y-2 border-[#1e1a18] py-28 overflow-hidden">
        <div className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(circle at 80% 20%, #d51f1f22 0%, transparent 60%)" }} />
        <div className="relative mx-auto max-w-6xl px-6 grid md:grid-cols-2 gap-14 items-center">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.25em] text-cola-red font-semibold mb-4">The BerryCola Story</p>
            <h2 className="font-display text-3xl sm:text-4xl text-cream leading-tight mb-6">Born from a bottle cap. Built for the stack.</h2>
            <p className="text-cream/65 leading-relaxed mb-4">BerryCola started with one charm, a tiny enamel bottle cap that wouldn't stop selling out. Today we design every charm in-house, testing weight, shine, and jingle until it feels right in the hand.</p>
            <p className="text-cream/65 leading-relaxed mb-8">No mass-produced plastic. No knockoffs. Just charms worth collecting, one clip at a time.</p>
            <Link to="/about" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#fbf5e9] text-espresso border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-sm font-semibold hover:text-cola-red transition-all">
              Read the full story <ArrowRight size={16} />
            </Link>
          </Reveal>
          <Reveal delay={0.15}>
            <div className={`grid ${storefront?.reviewSectionEnabled === false ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"} gap-8 bg-cream/5 rounded-3xl p-10 border-2 border-cream/20 shadow-[0_6px_0_rgba(0,0,0,0.35)]`}>
              <StatCounter
                value={storefront?.stats?.charmDesigns ?? (products ?? []).length}
                label="Charm Designs"
              />
              <StatCounter
                value={storefront?.stats?.collectionsCount ?? homeCategories.length}
                label="Collections"
              />
              <StatCounter
                value={storefront?.stats?.charmsShipped ?? 0}
                label="Charms Ordered"
              />
              {storefront?.reviewSectionEnabled !== false && (storefront?.stats?.averageRating != null ? (
                <StatCounter
                  value={storefront.stats.averageRating}
                  suffix="/5"
                  label="Verified Rating"
                  decimals={1}
                />
              ) : (
                <StatCounter
                  value={storefront?.stats?.totalReviews ?? 0}
                  label="Verified Reviews"
                />
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* TRUST STRIP & NEWSLETTER CTA */}
      <section className="mx-auto max-w-6xl px-6 py-20 grid sm:grid-cols-3 gap-8">
        {[
          { icon: Truck, title: "Fast, Free Shipping", copy: "On every order over ₹999, delivered pan-India." },
          { icon: ShieldCheck, title: "Built to Last", copy: "Tarnish-resistant plating, tested for everyday wear." },
          { icon: RotateCcw, title: "Easy 15-Day Returns", copy: "Not the one? Send it back, no questions asked." },
        ].map((item, i) => (
          <Reveal key={item.title} delay={i * 0.1} className="text-center group bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_4px_0_#1e1a18] rounded-3xl p-7">
            <div className="w-14 h-14 mx-auto rounded-full bg-white border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] group-hover:-translate-y-0.5 flex items-center justify-center mb-4 text-espresso group-hover:text-cola-red transition-all">
              <item.icon size={22} />
            </div>
            <h3 className="font-display text-lg text-espresso mb-1.5">{item.title}</h3>
            <p className="text-sm text-espresso/60">{item.copy}</p>
          </Reveal>
        ))}
      </section>

      <section className="relative mx-4 sm:mx-8 mb-24 rounded-[2rem] overflow-hidden bg-cola-red border-2 border-[#1e1a18] shadow-[0_6px_0_#1e1a18]">
        <div className="absolute inset-0 opacity-15" style={{ background: "radial-gradient(circle at 15% 30%, #fff 0%, transparent 45%)" }} />
        <div className="relative px-8 py-16 sm:py-20 text-center">
          <Reveal>
            <h2 className="font-display text-3xl sm:text-4xl text-cream mb-4 text-balance">Get first access to every drop</h2>
            <p className="text-cream/85 max-w-md mx-auto mb-8">Join the list for early access, restock alerts, and the occasional secret discount.</p>
            <div className="max-w-md mx-auto bg-[#fbf5e9] rounded-full p-1.5 border-2 border-[#1e1a18] shadow-[0_4px_0_#1e1a18]"><NewsletterForm variant="light" /></div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

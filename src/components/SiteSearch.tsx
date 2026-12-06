import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchProducts } from "../lib/api";
import type { Product } from "../data/products";

type SearchItem = {
  title: string;
  description: string;
  href: string;
  kind: "Page" | "Category" | "Product";
  terms: string;
  popular?: boolean;
};

const PUBLIC_PAGES: SearchItem[] = [
  { title: "Shop all", description: "Browse the full BerryCola collection.", href: "/shop", kind: "Page", terms: "shop products collection charms accessories", popular: true },
  { title: "Our story", description: "How BerryCola and its charms came to be.", href: "/about", kind: "Page", terms: "about story brand berrycola", popular: true },
  { title: "Track an order", description: "View order status and delivery updates.", href: "/orders", kind: "Page", terms: "order track tracking delivery shipping", popular: true },
  { title: "Shipping, returns & policies", description: "Find delivery, return and store information.", href: "/policies", kind: "Page", terms: "shipping delivery return refund exchange policy", popular: true },
  { title: "Contact us", description: "Get help from the BerryCola team.", href: "/contact", kind: "Page", terms: "contact help support message", popular: true },
  { title: "Your account", description: "Manage your profile and saved details.", href: "/account", kind: "Page", terms: "account profile member login", popular: false },
];

const RELATED_TERMS: Record<string, string[]> = {
  gift: ["present", "birthday", "surprise", "for her", "charm"],
  present: ["gift", "birthday", "surprise", "charm"],
  keychain: ["keyring", "bag charm", "charm", "accessory"],
  keyring: ["keychain", "bag charm", "charm"],
  pokemon: ["pokémon", "charizard", "collector", "trading card"],
  "pokémon": ["pokemon", "charizard", "collector", "trading card"],
  shipping: ["delivery", "dispatch", "order"],
  delivery: ["shipping", "dispatch", "order tracking"],
  return: ["returns", "refund", "exchange", "policy"],
  refund: ["return", "returns", "exchange", "policy"],
  bag: ["bag charm", "accessory", "keychain"],
  cute: ["charm", "gift", "accessory"],
};

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function productItem(product: Product): SearchItem {
  return {
    title: product.name,
    description: [product.category, product.blurb, product.badge].filter(Boolean).join(" · "),
    href: `/product/${encodeURIComponent(product.id)}`,
    kind: "Product",
    terms: [product.name, product.category, product.blurb, product.badge, "gift charm keychain accessory"].filter(Boolean).join(" "),
  };
}

function scoreItem(item: SearchItem, query: string) {
  const q = normalize(query);
  const corpus = normalize(`${item.title} ${item.description} ${item.terms}`);
  if (!q) return item.popular ? 1 : 0;
  let score = corpus.includes(q) ? 12 : 0;
  const tokens = q.split(/\s+/).filter((token) => token.length > 1);
  for (const token of tokens) {
    if (corpus.split(" ").some((word) => word === token)) score += 5;
    else if (corpus.includes(token)) score += 2;
    for (const related of RELATED_TERMS[token] ?? []) {
      const alias = normalize(related);
      if (corpus.includes(alias)) score += 1.5;
    }
  }
  return score;
}

export default function SiteSearch({ open, categories, onClose }: { open: boolean; categories: string[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [productsLoaded, setProductsLoaded] = useState(false);

  useEffect(() => {
    if (!open || productsLoaded || loading) return;
    setLoading(true);
    fetchProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => {
        setProductsLoaded(true);
        setLoading(false);
      });
  }, [open, productsLoaded, loading]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const categoryItems: SearchItem[] = categories.map((category) => ({
      title: category,
      description: `Shop the ${category} collection.`,
      href: `/shop?category=${encodeURIComponent(category)}`,
      kind: "Category",
      terms: `${category} charm keychain gift accessory collection`,
      popular: true,
    }));
    const allItems = [...PUBLIC_PAGES, ...categoryItems, ...products.map(productItem)];
    return allItems
      .map((item) => ({ item, score: scoreItem(item, query) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
      .slice(0, 8)
      .map(({ item }) => item);
  }, [categories, products, query]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-espresso/45 px-4 pb-8 pt-[12vh] backdrop-blur-sm sm:pt-[15vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Search BerryCola"
            className="w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-[#1e1a18] bg-[#fbf5e9] shadow-[0_8px_0_#1e1a18]"
            initial={{ y: -12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -8, scale: 0.99 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b-2 border-espresso/10 px-5 py-4">
              <Search className="shrink-0 text-cola-red" size={21} />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search charms, gifts, shipping…"
                aria-label="Search products and pages"
                className="min-w-0 flex-1 bg-transparent text-base text-espresso outline-none placeholder:text-espresso/45 sm:text-lg"
              />
              <button type="button" onClick={onClose} aria-label="Close search" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-espresso/60 transition-colors hover:bg-espresso/5 hover:text-cola-red">
                <X size={19} />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-3 sm:p-4">
              <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-espresso/45">
                {query.trim() ? "Search results" : "Popular searches"}
              </p>
              {loading && products.length === 0 && query.trim() ? (
                <p className="px-3 py-5 text-sm text-espresso/55">Looking through the collection…</p>
              ) : results.length ? (
                <div className="grid gap-1">
                  {results.map((item) => (
                    <Link key={`${item.kind}-${item.href}`} to={item.href} onClick={onClose} className="group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-white">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-espresso group-hover:text-cola-red">{item.title}</span>
                          <span className="shrink-0 rounded-full bg-cola-red/8 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-cola-red">{item.kind}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-espresso/55">{item.description}</span>
                      </span>
                      <ArrowUpRight className="shrink-0 text-espresso/35 transition-colors group-hover:text-cola-red" size={16} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="px-3 py-5 text-sm text-espresso/55">No matches yet. Try a product, collection, gift, or delivery keyword.</p>
              )}
              {query.trim() && <p className="px-3 pb-1 pt-3 text-[10px] text-espresso/40">Results include related products and collections. Admin pages are never shown.</p>}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

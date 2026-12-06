import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Search, User, LayoutDashboard } from "lucide-react";
import logo from "../assets/berrycola-logo.jpg";
import shoppingCart from "../assets/shopping-cart.png";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useOrderUpdates } from "../context/OrderUpdatesContext";
import { fetchCategories } from "../lib/api";
import SiteSearch from "./SiteSearch";

const NAV_LINKS = [
  { label: "Shop", href: "/shop" },
  { label: "Our Story", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export default function Navbar({ announcementVisible = false }: { announcementVisible?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const { count, openCart } = useCart();
  const { firebaseUser, profile } = useAuth();
  const { updates } = useOrderUpdates();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(console.error);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      const isTyping = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if (isTyping) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  return (
    <>
      <motion.header
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`fixed inset-x-0 z-50 transition-[top,background-color] duration-300 backdrop-blur-md ${announcementVisible ? "top-8" : "top-0"} ${
  scrolled
    ? "bg-[#fbf5e9]/65 shadow-[0_1px_0_rgba(60,38,32,0.08)]"
    : "bg-[#fbf5e9]/45"
}`}
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 flex items-center justify-between h-20">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src={logo}
              alt="BerryCola"
              className="w-20 h-20 rounded-full shadow-md transition-transform duration-300 group-hover:rotate-12"
            />
            <span className="font-display text-lg via-black hidden sm:block">
              Berrycola
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-9">
            {[NAV_LINKS[0], ...categories.map((category) => ({
              label: category,
              href: `/shop?category=${encodeURIComponent(category)}`,
            })), ...NAV_LINKS.slice(1)].map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="relative text-[13px] font-medium uppercase tracking-[0.12em] text-espresso/80 hover:text-cola-red transition-colors after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-0 after:h-[1.5px] after:bg-cola-red hover:after:w-full after:transition-all after:duration-300"
              >
                {link.label}
              </Link>
            ))}
            {firebaseUser && (
              <Link to="/orders" className="relative text-[13px] font-medium uppercase tracking-[0.12em] text-espresso/80 hover:text-cola-red transition-colors">
                Orders
                {updates.length > 0 && <span className="absolute -top-1.5 -right-3 h-2 w-2 rounded-full bg-[#fbf5e9]" />}
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <button
              aria-label="Search"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              data-ripple
              data-ripple-tone="red"
              onClick={() => setSearchOpen(true)}
              className="flex w-9 h-9 items-center justify-center rounded-full bg-cola-red border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-[#fbf5e9] hover:text-black transition-all"
            >
              <Search size={17} />
            </button>
            <Link
              to={firebaseUser ? "/account" : "/login"}
              aria-label={firebaseUser ? "Account" : "Login"}
              data-ripple
              data-ripple-tone="red"
              className="relative hidden sm:flex w-9 h-9 items-center justify-center rounded-full bg-cola-red border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-[#fbf5e9] hover:text-black transition-all"
            >
              <User size={17} />
              {updates.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cola-red border border-[#1e1a18]" />
              )}
            </Link>
            {profile?.isAdmin && (
              <Link
                to="/admin/analytics"
                aria-label="Admin dashboard"
                title="Admin dashboard"
                data-ripple
                data-ripple-tone="red"
                className="flex w-9 h-9 items-center justify-center rounded-full bg-cola-red border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-[#fbf5e9] hover:text-black transition-all"
              >
                <LayoutDashboard size={17} />
              </Link>
            )}
            <button
              aria-label="Open cart"
              data-ripple
              data-ripple-tone="red"
              onClick={openCart}
              className="group relative flex w-9 h-9 items-center justify-center rounded-full bg-cola-red border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-cola-red hover:text-black transition-all"
            >
              <span
                aria-hidden="true"
                className="h-[18px] w-[18px] bg-[#fbf5e9] transition-colors group-hover:bg-cola-red"
                style={{
                  maskImage: `url(${shoppingCart})`,
                  WebkitMaskImage: `url(${shoppingCart})`,
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                  WebkitMaskPosition: "center",
                  maskSize: "contain",
                  WebkitMaskSize: "contain",
                }}
              />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute -top-1.5 -right-1.5 h-[18px] min-w-[18px] px-1 rounded-full bg-cola-red border border-[#1e1a18] text-cream text-[10px] font-bold flex items-center justify-center"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
            <button
              aria-label="Toggle menu"
              data-ripple
              data-ripple-tone="cream"
              onClick={() => setMenuOpen((v) => !v)}
              className="md:hidden flex w-9 h-9 items-center justify-center rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-espresso hover:text-cola-red transition-all"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className={`fixed ${announcementVisible ? "top-28" : "top-20"} inset-x-0 z-40 bg-cream/98 backdrop-blur-md shadow-lg md:hidden overflow-hidden`}
          >
            <nav className="flex flex-col px-6 py-6 gap-1">
              {NAV_LINKS.map((link, i) => (
                <motion.div
                  key={link.label}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link
                    to={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="block py-3 text-lg font-display text-espresso border-b border-espresso/10"
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: NAV_LINKS.length * 0.05 }}
              >
                <Link
                  to={firebaseUser ? "/account" : "/login"}
                  onClick={() => setMenuOpen(false)}
                  className="block py-3 text-lg font-display text-espresso border-b border-espresso/10"
                >
                  {firebaseUser ? "Account" : "Login"}
                </Link>
              </motion.div>
              {firebaseUser && (
                <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: (NAV_LINKS.length + 0.5) * 0.05 }}>
                  <Link to="/orders" onClick={() => setMenuOpen(false)} className="block py-3 text-lg font-display text-espresso border-b border-espresso/10">
                    My orders {updates.length > 0 ? `(${updates.length} updates)` : ""}
                  </Link>
                </motion.div>
              )}
              {profile?.isAdmin && (
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: (NAV_LINKS.length + 1) * 0.05 }}
                >
                  <Link
                    to="/admin/analytics"
                    onClick={() => setMenuOpen(false)}
                    className="block py-3 text-lg font-display text-cola-red border-b border-espresso/10"
                  >
                    Admin dashboard
                  </Link>
                </motion.div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
      <SiteSearch open={searchOpen} categories={categories} onClose={() => setSearchOpen(false)} />
    </>
  );
}

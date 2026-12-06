import { Suspense, lazy, useEffect, useState } from "react";
import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import Navbar from "./components/Navbar";
import AnnouncementBanner from "./components/AnnouncementBanner";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import IntroSplash from "./components/IntroSplash";
import { CartProvider } from "./context/CartContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { OrderUpdatesProvider } from "./context/OrderUpdatesContext";
import OrderUpdateBanner from "./components/OrderUpdateBanner";
import { RequireAdmin, RequireAuth } from "./components/ProtectedRoute";
import { track } from "./lib/analytics";
import { fetchStorefront } from "./lib/api";
import WhatsAppButton from "./components/WhatsAppButton";

const Home = lazy(() => import("./pages/Home"));
const Shop = lazy(() => import("./pages/Shop"));
const Product = lazy(() => import("./pages/Product"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Account = lazy(() => import("./pages/Account"));
const CustomerOrders = lazy(() => import("./components/CustomerOrders"));
const CheckoutReceipt = lazy(() => import("./components/CheckoutReceipt"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminMessages = lazy(() => import("./pages/admin/AdminMessages"));
const AdminStorefront = lazy(() => import("./pages/admin/AdminStorefront"));
const AdminPromos = lazy(() => import("./pages/admin/AdminPromos"));
const ComingSoon = lazy(() => import("./pages/ComingSoon"));
const NewsletterUnsubscribe = lazy(() => import("./pages/NewsletterUnsubscribe"));
const Policies = lazy(() => import("./pages/Policies"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageViewTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    track("page_view");
  }, [pathname]);
  return null;
}

function ContentGuard({ storeConfig, children }: { storeConfig: any; children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const location = useLocation();

  const isAdmin = Boolean(profile?.isAdmin || user?.isAdmin || (user as any)?.is_admin || (user as any)?.role === "admin");
  const isAuthOrAdminRoute =
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/login") ||
    location.pathname === "/newsletter/unsubscribe";

  // Block non-admins from all storefront pages when comingSoon is active
  if (Boolean(storeConfig?.comingSoon) && !isAdmin && !isAuthOrAdminRoute) {
    return <ComingSoon />;
  }

  return <>{children}</>;
}

const INTRO_LAST_SHOWN_KEY = "bc-intro-last-shown";
const INTRO_COOLDOWN_MS = 3 * 60 * 60 * 1000;

function shouldShowIntro() {
  try {
    const lastShown = Number(localStorage.getItem(INTRO_LAST_SHOWN_KEY) || 0);
    return !lastShown || Date.now() - lastShown >= INTRO_COOLDOWN_MS;
  } catch {
    return true;
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(shouldShowIntro);
  const [manualIntro, setManualIntro] = useState(false);
  const [introReplayKey, setIntroReplayKey] = useState(0);
  const [storeConfig, setStoreConfig] = useState<any>(null);

  const unlockSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx: AudioContext = (window as any).__bcSharedAudioCtx || new AudioCtx();
        (window as any).__bcSharedAudioCtx = ctx;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      }
    } catch {
      // Ignore if AudioContext is unavailable
    }
    (window as any).__bcAudioUnlocked = true;
    window.dispatchEvent(new Event("bc-audio-unlocked"));
  };

  useEffect(() => {
    if (!showIntro) return;
    try {
      localStorage.setItem(INTRO_LAST_SHOWN_KEY, String(Date.now()));
    } catch {
      // Splash still works when storage is unavailable.
    }
  }, [showIntro]);

  useEffect(() => {
    const findControl = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>("button[data-ripple], a[data-ripple]") : null;
    const updatePointer = (event: PointerEvent, force = false) => {
      const control = findControl(event.target);
      if (!control) return;
      if (!force && control.classList.contains("is-hover-rippling")) return;
      const rect = control.getBoundingClientRect();
      control.style.setProperty("--pointer-x", `${event.clientX - rect.left}px`);
      control.style.setProperty("--pointer-y", `${event.clientY - rect.top}px`);
      control.style.setProperty("--ripple-diameter", `${Math.ceil(Math.hypot(rect.width, rect.height) * 2)}px`);
      if (getComputedStyle(control).position === "static") control.style.position = "relative";
      control.classList.add("ripple-control");
    };
    const startHoverRipple = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const control = findControl(event.target);
      if (!control || (event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) return;
      updatePointer(event, true);
      control.classList.remove("is-hover-rippling");
      void control.offsetWidth;
      control.classList.add("is-hover-rippling");
      window.setTimeout(() => control.classList.remove("is-hover-rippling"), 10);
    };
    const startRipple = (event: PointerEvent) => {
      const control = findControl(event.target);
      if (!control || control.matches(":disabled")) return;
      updatePointer(event, true);
      control.classList.remove("is-rippling");
      void control.offsetWidth;
      control.classList.add("is-rippling");
      window.setTimeout(() => control.classList.remove("is-rippling"), 10);
    };

    document.addEventListener("pointermove", updatePointer, true);
    document.addEventListener("pointerover", startHoverRipple, true);
    document.addEventListener("pointerdown", startRipple, true);
    return () => {
      document.removeEventListener("pointermove", updatePointer, true);
      document.removeEventListener("pointerover", startHoverRipple, true);
      document.removeEventListener("pointerdown", startRipple, true);
    };
  }, []);

  useEffect(() => {
    const loadStorefront = () => {
      fetchStorefront().then((data) => {
        setStoreConfig(data);
        if (showIntro && !manualIntro && data.splashEnabled === false) {
          setShowIntro(false);
        }
      }).catch((err) => console.error("Failed to load storefront config:", err));
    };
    loadStorefront();
    window.addEventListener("bc-storefront-settings-updated", loadStorefront);
    return () => window.removeEventListener("bc-storefront-settings-updated", loadStorefront);
  }, [showIntro, manualIntro]);

  const finishIntro = () => {
    setShowIntro(false);
    setManualIntro(false);
  };

  const replayIntro = () => {
    setManualIntro(true);
    setIntroReplayKey((key) => key + 1);
    setShowIntro(true);
  };

  const announcementMessages: string[] = storeConfig?.announcementMessages ?? [storeConfig?.announcementText ?? "New drop every Friday"];
  const announcementVisible = storeConfig?.announcementEnabled !== false && announcementMessages.some((message) => message.trim());

  return (
    <AuthProvider>
      <OrderUpdatesProvider>
        <CartProvider>
          <AnimatePresence>
            {showIntro && (
              <IntroSplash key={introReplayKey} onFinish={finishIntro} onUnlockSound={unlockSound} />
            )}
          </AnimatePresence>

          <ScrollToTop />
          <PageViewTracker />

          <ContentGuard storeConfig={storeConfig}>
            <AnnouncementBanner visible={announcementVisible} messages={announcementMessages} />
            <Navbar announcementVisible={announcementVisible} />
            <OrderUpdateBanner announcementVisible={announcementVisible} />
            <CartDrawer />

            <main className={announcementVisible ? "pt-8" : undefined}>
              <Suspense fallback={<div className="min-h-[50vh] bg-cream" aria-label="Loading page" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/product/:id" element={<Product />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/policies" element={<Policies />} />
                <Route path="/newsletter/unsubscribe" element={<NewsletterUnsubscribe />} />
                <Route path="/login" element={<Login />} />
                <Route path="/checkout" element={<CheckoutReceipt />} />

                <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
                <Route path="/orders" element={<RequireAuth><CustomerOrders /></RequireAuth>} />

                <Route path="/admin" element={<Navigate to="/admin/analytics" replace />} />
                <Route path="/admin/orders" element={<RequireAdmin><AdminOrders /></RequireAdmin>} />
                <Route path="/admin/analytics" element={<RequireAdmin><AdminAnalytics /></RequireAdmin>} />
                <Route path="/admin/customers" element={<RequireAdmin><AdminCustomers /></RequireAdmin>} />
                <Route path="/admin/messages" element={<RequireAdmin><AdminMessages /></RequireAdmin>} />
                <Route path="/admin/products" element={<RequireAdmin><AdminProducts /></RequireAdmin>} />
                <Route path="/admin/storefront" element={<RequireAdmin><AdminStorefront /></RequireAdmin>} />
                <Route path="/admin/promos" element={<RequireAdmin><AdminPromos /></RequireAdmin>} />
              </Routes>
              </Suspense>
            </main>

            <WhatsAppButton />
            <Footer onReplayIntro={replayIntro} />
          </ContentGuard>
        </CartProvider>
      </OrderUpdatesProvider>
    </AuthProvider>
  );
}

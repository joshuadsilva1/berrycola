import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  UserCheck,
} from "lucide-react";
import logo from "../assets/berrycola-logo.jpg";
import receiptPrintWav from "../assets/receipt-print.wav";
import { useCart } from "../context/CartContext";
import { useAuth, isProfileComplete } from "../context/AuthContext";
import { variantPrice } from "../data/products";
import { createRazorpayOrder, fetchStorefront, placeOrder, updateMyProfile, verifyRazorpayPayment, type Order } from "../lib/api";

const BARCODE_PATTERN = [
  3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2,
  3, 1, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2,
];

const TOP_PEEK_BARCODE = [
  2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 1, 3, 1,
  2, 2, 1, 3, 1, 1, 2, 3, 1, 2,
];

interface ReceiptItemSnapshot {
  key: string;
  productId: string;
  variantId?: string | null;
  name: string;
  variantLabel?: string;
  qty: number;
  unitPrice: number;
  imageUrl?: string;
}

const LAST_RECEIPT_STORAGE_KEY = "bc-last-printed-receipt";

export default function CheckoutReceipt() {
  const cart = useCart();
  const { firebaseUser, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [muted, setMuted] = useState(false);
  const [printKey, setPrintKey] = useState(0);
  const [isPrinting, setIsPrinting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [customerNote, setCustomerNote] = useState("");
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [addAddress, setAddAddress] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);
  const [newAddress, setNewAddress] = useState({ address: "", city: "", state: "", pincode: "" });
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [shippingMethod, setShippingMethod] = useState<"standard" | "express">("standard");
  const [shippingOptions, setShippingOptions] = useState({ standard: 79, express: 150, paymentProcessingFee: 0, freeShippingThreshold: 999 });

  const [completedOrder, setCompletedOrder] = useState<Order | null>(() => {
    try {
      const saved = sessionStorage.getItem(LAST_RECEIPT_STORAGE_KEY);
      if (saved && cart.lines.length === 0) {
        return JSON.parse(saved).order ?? null;
      }
    } catch {}
    return null;
  });

  const [printedItemsSnapshot, setPrintedItemsSnapshot] = useState<
    ReceiptItemSnapshot[] | null
  >(() => {
    try {
      const saved = sessionStorage.getItem(LAST_RECEIPT_STORAGE_KEY);
      if (saved && cart.lines.length === 0) {
        return JSON.parse(saved).items ?? null;
      }
    } catch {}
    return null;
  });

  const printAudioRef = useRef<HTMLAudioElement | null>(null);
  const mapsAddressInputRef = useRef<HTMLInputElement | null>(null);
  const printSoundTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetchStorefront().then((settings) => {
      if (settings.shippingOptions) setShippingOptions(settings.shippingOptions);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!addAddress || !apiKey || !mapsAddressInputRef.current) return;
    const attachAutocomplete = () => {
      const maps = (window as any).google?.maps;
      if (!maps?.places?.Autocomplete || !mapsAddressInputRef.current) return;
      const autocomplete = new maps.places.Autocomplete(mapsAddressInputRef.current, {
        componentRestrictions: { country: "in" },
        fields: ["address_components", "formatted_address", "geometry"],
        types: ["address"],
      });
      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        const parts: Record<string, string> = {};
        for (const component of place.address_components ?? []) {
          for (const type of component.types) parts[type] = component.long_name;
        }
        setNewAddress((current) => ({
          address: place.formatted_address || current.address,
          city: parts.locality || parts.postal_town || parts.administrative_area_level_2 || current.city,
          state: parts.administrative_area_level_1 || current.state,
          pincode: parts.postal_code || current.pincode,
        }));
      });
    };
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]');
    if ((window as any).google?.maps?.places) attachAutocomplete();
    else if (existingScript) existingScript.addEventListener("load", attachAutocomplete, { once: true });
    else {
      const script = document.createElement("script");
      script.dataset.googleMaps = "true";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
      script.async = true;
      script.onload = attachAutocomplete;
      document.head.appendChild(script);
    }
  }, [addAddress]);

  // Build current receipt items from either completed order snapshot or live cart
  const liveItems: ReceiptItemSnapshot[] = cart.lines.map((line) => ({
    key: line.key,
    productId: line.product.id,
    variantId: line.variant?.id ?? null,
    name: line.product.name,
    variantLabel: line.variant?.label,
    qty: line.qty,
    unitPrice: variantPrice(line.product, line.variant),
    imageUrl: line.variant?.imageUrl || line.product.imageUrl,
  }));

  const displayItems = printedItemsSnapshot ?? liveItems;
  const savedAddresses = profile?.savedAddresses ?? (profile?.address ? [{ id: "profile-default", label: "Profile address", address: profile.address, city: profile.city ?? "", state: profile.state ?? "", pincode: profile.pincode ?? "", isDefault: true }] : []);
  const selectedAddress = savedAddresses.find((address) => address.id === selectedAddressId) ?? savedAddresses.find((address) => address.isDefault) ?? savedAddresses[0];

  useEffect(() => {
    if (!selectedAddressId && savedAddresses.length) setSelectedAddressId(savedAddresses.find((address) => address.isDefault)?.id ?? savedAddresses[0].id ?? "profile-default");
  }, [profile?.savedAddresses]);

  const rawSubtotal = displayItems.reduce(
    (sum, item) => sum + item.unitPrice * item.qty,
    0
  );
  const discountAmount = completedOrder?.discountTotal ?? completedOrder?.discountAmount ?? 0;
  const activeShippingMethod = completedOrder?.shippingMethod ?? shippingMethod;
  const configuredShippingFee = activeShippingMethod === "express"
    ? shippingOptions.express
    : shippingOptions.freeShippingThreshold > 0 && rawSubtotal >= shippingOptions.freeShippingThreshold
      ? 0
      : shippingOptions.standard;
  const shippingFee = completedOrder?.shippingFee ?? configuredShippingFee;
  const processingFee = completedOrder?.paymentProcessingFee ?? shippingOptions.paymentProcessingFee;
  const finalTotal = completedOrder?.total ?? Math.max(0, rawSubtotal - discountAmount) + shippingFee + processingFee;

  const heroImage =
    displayItems.find((item) => item.imageUrl)?.imageUrl || logo;

  const playReceiptPrintSound = () => {
    if (muted) return;
    try {
      if (!printAudioRef.current) {
        printAudioRef.current = new Audio(receiptPrintWav);
      }
      const audio = printAudioRef.current;
      audio.volume = 0.85;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch {
      // Ignore playback errors
    }
  };

  const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

  const triggerReprint = () => {
    setIsPrinting(true);
    setPrintKey((k) => k + 1);
    playReceiptPrintSound();
    if (printSoundTimerRef.current) {
      window.clearTimeout(printSoundTimerRef.current);
    }
    printSoundTimerRef.current = window.setTimeout(() => {
      setIsPrinting(false);
    }, 2350);
  };

  // Receipt animation is reserved for the post-payment receipt.
  useEffect(() => {
    if (completedOrder && displayItems.length > 0 && printKey === 0) {
      triggerReprint();
    }

    return () => {
      if (printAudioRef.current) {
        printAudioRef.current.pause();
      }
      if (printSoundTimerRef.current) {
        window.clearTimeout(printSoundTimerRef.current);
      }
    };
  }, []);

  const handleProceedToPayment = async () => {
    if (!firebaseUser || !profile || !liveItems.length || isPlacingOrder || completedOrder) return;
    if (!import.meta.env.VITE_RAZORPAY_KEY_ID) {
      setOrderError("Razorpay key ID is missing. Add VITE_RAZORPAY_KEY_ID to the frontend environment.");
      return;
    }
    setIsPlacingOrder(true);
    setOrderError(null);
    
    const snapshot = [...liveItems];
    setPrintedItemsSnapshot(snapshot);

    try {
      // 1. Load Razorpay SDK first
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        throw new Error("Razorpay failed to load. Please check your internet connection.");
      }

      // 2. Create the order in your database (Status will be pending/unpaid initially)
      const deliveryAddress = addAddress ? newAddress : selectedAddress;
      if (!deliveryAddress?.address || !deliveryAddress.city || !deliveryAddress.pincode) throw new Error("Choose or add a complete delivery address.");
      if (addAddress && saveAddress && profile) {
        const addressToSave = { ...newAddress, label: "Delivery address", id: `address-${Date.now()}` };
        await updateMyProfile({ name: profile.name || "", email: profile.email || "", phone: profile.phone || "", address: profile.address || "", city: profile.city || "", state: profile.state || "", pincode: profile.pincode || "", savedAddresses: [...savedAddresses, addressToSave] });
      }
      const order = await placeOrder({
        customer: {
          name: profile.name || firebaseUser.displayName || "Collector",
          email: profile.email || firebaseUser.email || "",
          phone: profile.phone || firebaseUser.phoneNumber || undefined,
          address: deliveryAddress.address,
          city: deliveryAddress.city,
          state: deliveryAddress.state || undefined,
          pincode: deliveryAddress.pincode,
        },
        items: snapshot.map((item) => ({
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          quantity: item.qty,
        })),
        shippingMethod,
        customerNote: customerNote.trim() || undefined,
      });

      // 3. Define backend API base URL
      // 4. Request a Razorpay Order ID from your backend
      const rzpOrderData = await createRazorpayOrder(order.id);

      // 5. Open the Razorpay Payment Modal
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: rzpOrderData.amount,
        currency: rzpOrderData.currency,
        name: "BerryCola",
        description: "BerryCola Order",
        order_id: rzpOrderData.id,
        handler: async function (response: any) {
          try {
            // 6. Payment successful on frontend! Verify signature with backend
            const verifyData = await verifyRazorpayPayment(response);

            if (verifyData.status === "success") {
              // 7. VERIFIED! Now we show the receipt and clear the cart
              setCompletedOrder(verifyData.order);
              cart.clearCart();
              try {
                sessionStorage.setItem(LAST_RECEIPT_STORAGE_KEY, JSON.stringify({ order: verifyData.order, items: snapshot }));
              } catch {}
            } else {
              setOrderError("Payment verification failed! Please contact support.");
            }
          } catch (err) {
            setOrderError("Error verifying payment.");
          }
        },
        prefill: {
          name: profile.name || firebaseUser.displayName || "",
          email: profile.email || firebaseUser.email || "",
          contact: profile.phone || firebaseUser.phoneNumber || "",
        },
        theme: {
          color: "#d51f1f", // BerryCola Red
        },
      };

      const rzp = new (window as any).Razorpay(options);
      
      // Handle if user closes the modal or payment fails
      rzp.on("payment.failed", function (response: any) {
        setOrderError(`Payment failed: ${response.error.description}`);
      });
      
      rzp.open();

    } catch (err: any) {
      setPrintedItemsSnapshot(null);
      setOrderError(err?.message || "Couldn't prepare your order.");
    } finally {
      // Re-enable the button so they can try again if they closed the popup
      setIsPlacingOrder(false); 
    }
  };

  // Redirect unauthenticated users to login first
  if (!authLoading && !firebaseUser) {
    return <Navigate to="/login" state={{ from: "/checkout" }} replace />;
  }

  // Redirect users who haven't completed their profile yet to /account first
  if (!authLoading && profile && !isProfileComplete(profile)) {
    return <Navigate to="/account" state={{ from: "/checkout" }} replace />;
  }

  // Format date & time like reference receipt: 2026.10.19 04:42 (IST)
  const nowDate = completedOrder?.createdAt
    ? new Date(completedOrder.createdAt)
    : new Date();
  const formattedDateDots = `${nowDate.getFullYear()}.${String(
    nowDate.getMonth() + 1
  ).padStart(2, "0")}.${String(nowDate.getDate()).padStart(2, "0")}`;
  const formattedTime = nowDate.toLocaleTimeString("en-IN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });

  const receiptOrderId = completedOrder?.id
    ? completedOrder.id.slice(0, 8).toUpperCase()
    : "PRINTING";

  const customerDisplayName =
    profile?.name || firebaseUser?.displayName || "BERRYCOLA COLLECTOR";
  const customerAddressLine = [profile?.address, profile?.city, profile?.state, profile?.pincode]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="relative min-h-screen bg-[#efeeea] text-[#141414] pt-24 pb-24 overflow-x-hidden">
      {/* Condensed & Monospace Receipt Fonts */}
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=Oswald:wght@700&display=swap');
          .font-receipt-mono { font-family: 'Courier Prime', 'Courier New', monospace; }
          .font-receipt-condensed { font-family: 'Oswald', 'Impact', 'Arial Narrow', sans-serif; }
        `}
      </style>

      <audio ref={printAudioRef} src={receiptPrintWav} preload="auto" />

      {/* KIOSK METAL PANEL TEXTURE & VERTICAL SEAMS (Matches reference kiosk booth) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0px, rgba(255,255,255,0.35) 1px, transparent 1px, transparent 4px)",
        }}
      />

      {/* Left vertical kiosk seam */}
      <div className="pointer-events-none fixed top-0 bottom-0 left-4 sm:left-12 md:left-[16%] w-[2px] bg-gradient-to-r from-black/20 via-black/5 to-white/80 z-10" />

      {/* Right vertical kiosk seam */}
      <div className="pointer-events-none fixed top-0 bottom-0 right-4 sm:right-12 md:right-[16%] w-[2px] bg-gradient-to-r from-black/20 via-black/5 to-white/80 z-10" />

      {/* Bottom Horizontal Kiosk Panel Seam & Dual Metal Latches (Matches reference image bottom) */}
      <div className="pointer-events-none absolute bottom-16 inset-x-0 h-[3px] bg-gradient-to-b from-black/25 via-black/10 to-white/80 z-0">
        <div className="absolute top-3 left-6 sm:left-16 md:left-[18%] w-12 h-5 rounded-full bg-gradient-to-b from-[#9e9e9e] via-[#707070] to-[#4a4a4a] border border-[#3d3d3d] shadow-[0_2px_4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.6)]" />
        <div className="absolute top-3 right-6 sm:right-16 md:right-[18%] w-12 h-5 rounded-full bg-gradient-to-b from-[#9e9e9e] via-[#707070] to-[#4a4a4a] border border-[#3d3d3d] shadow-[0_2px_4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.6)]" />
      </div>

      {completedOrder && <>
      {/* Top Floating Tactile Keycap Controls */}
      <div className="relative z-30 max-w-2xl mx-auto px-4 mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate("/shop")}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-xs font-extrabold uppercase  text-espresso hover:text-cola-red transition-all cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back to Shop
        </button>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => navigate("/account")}
            title="View Collector Profile"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-xs font-extrabold uppercase  text-espresso hover:text-cola-red transition-all cursor-pointer"
          >
            <UserCheck size={14} />
            Profile
          </button>

          <button
            onClick={triggerReprint}
            title="Re-print receipt with sound"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 text-xs font-extrabold uppercase  text-espresso hover:text-cola-red transition-all cursor-pointer"
          >
            <RotateCcw size={14} className={isPrinting ? "animate-spin" : ""} />
            Re-Print
          </button>

          <button
            onClick={() => {
              setMuted((m) => {
                const next = !m;
                if (next && printAudioRef.current) {
                  printAudioRef.current.pause();
                }
                return next;
              });
            }}
            title={muted ? "Unmute printer sound" : "Mute printer sound"}
            aria-label={muted ? "Unmute printer sound" : "Mute printer sound"}
            data-ripple
            data-ripple-tone="cream"
            className="w-9 h-9 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 flex items-center justify-center text-espresso hover:text-cola-red transition-all cursor-pointer"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </div>

      {/* =====================================================================
          1. KIOSK FLUORESCENT LIGHTBOX SIGN & CHROME DISPENSER SLOT
         ===================================================================== */}
      <div className="relative flex flex-col items-center px-4">
        {/* Outer Chrome Bezel of Backlit Sign (Matches reference lightbox) */}
        <div
          onClick={triggerReprint}
          title="Click to re-print receipt"
          className="relative z-20 w-full max-w-[410px] rounded-[3px] p-[7px] bg-gradient-to-b from-[#e4e4e4] via-[#ffffff] to-[#b5b5b5] border border-[#9e9e9e] shadow-[0_14px_28px_rgba(0,0,0,0.16),0_3px_6px_rgba(0,0,0,0.12)] cursor-pointer"
        >
          {/* Second Inner Metallic Step Bezel */}
          <div className="p-[5px] bg-gradient-to-b from-[#bdbdbd] via-[#e8e8e8] to-[#9a9a9a] border border-[#8a8a8a] shadow-inner">
            {/* Frosted Backlit Acrylic Panel with Dual Fluorescent Tubes */}
            <div className="relative h-[126px] bg-gradient-to-b from-[#e9eef2] via-[#f7fafe] to-[#e5eaee] border border-[#b0b5b9] shadow-[inset_0_2px_10px_rgba(0,0,0,0.12)] flex items-center justify-center overflow-hidden">
              {/* Top glowing fluorescent tube */}
              <div className="absolute top-[24px] left-3 right-3 h-[16px] rounded-full bg-white shadow-[0_0_22px_10px_rgba(255,255,255,0.98),0_0_40px_16px_rgba(220,238,255,0.85)] blur-[1px]" />
              {/* Bottom glowing fluorescent tube */}
              <div className="absolute bottom-[24px] left-3 right-3 h-[16px] rounded-full bg-white shadow-[0_0_22px_10px_rgba(255,255,255,0.98),0_0_40px_16px_rgba(220,238,255,0.85)] blur-[1px]" />

              {/* Subtle acrylic horizontal diffusion sheen */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/[0.04] via-transparent to-black/[0.04] pointer-events-none" />

              {/* Original BerryCola Logo + Brand Font (Luckiest Guy / font-display) */}
              <div className="relative z-10 flex items-center gap-3.5 px-4">
                <img
                  src={logo}
                  alt="BerryCola"
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-md border-2 border-[#1e1a18] shrink-0"
                />
                <span className="font-display text-3xl sm:text-4xl tracking-wide text-espresso drop-shadow-[0_2px_8px_rgba(255,255,255,0.95)] pt-1">
                  BerryCola
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            2. CHROME DISPENSER SLOT + THERMAL RECEIPT EMERGING FROM INSIDE SLIT
           ===================================================================== */}
        <div className="relative mt-6 w-full max-w-[380px] flex flex-col items-center">
          {/* Upper Chrome Lip & Recessed Dark Cavity (Behind paper exit lip) */}
          <div className="relative z-10 w-full h-[42px] rounded-[3px] p-[4px] bg-gradient-to-b from-[#ededed] via-[#cccccc] to-[#8a8a8a] border border-[#767676] shadow-[0_8px_18px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
            {/* Inner recessed steel cavity */}
            <div className="w-full h-full bg-gradient-to-b from-[#1a1a1a] via-[#2b2b2b] to-[#bcbcbc] rounded-[2px] px-2 flex flex-col justify-between shadow-[inset_0_5px_10px_rgba(0,0,0,0.9)]">
              {/* Top dark thermal exit slit */}
              <div className="w-full h-[14px] bg-[#0e0e0e] rounded-t-[1px] border-b border-white/10" />
              {/* Lower chrome roller bar (paper curves OVER this bar!) */}
              <div className="w-full h-[10px] bg-gradient-to-b from-[#ffffff] via-[#d4d4d4] to-[#7a7a7a] border-t border-white rounded-b-[1px] flex items-center justify-between px-1">
                <div className="w-2.5 h-3 bg-gradient-to-b from-[#e0e0e0] to-[#555] border border-[#333] -mt-2" />
                <div className="w-2.5 h-3 bg-gradient-to-b from-[#e0e0e0] to-[#555] border border-[#333] -mt-2" />
              </div>
            </div>
          </div>

          {/* Upper Chrome Overhang Lip (z-30 so the paper emerges from UNDER this top metal lip!) */}
          <div className="pointer-events-none absolute top-0 inset-x-0 h-[15px] z-30 rounded-t-[3px] p-[4px] pb-0 bg-gradient-to-b from-[#f0f0f0] to-[#c8c8c8] border-t border-x border-[#767676]">
            <div className="w-full h-full bg-gradient-to-b from-[#111111] to-[#262626] shadow-[0_3px_6px_rgba(0,0,0,0.65)]" />
          </div>

          {/* RECEIPT PAPER FEED CHUTE (Clipped strictly at the upper slit line y=15px, z-20 so it curves OVER the lower chrome roller bar) */}
          <div className="relative z-20 w-full flex justify-center -mt-[27px] overflow-hidden pt-[2px] pb-16 px-3">
            <div className="w-full max-w-[308px] overflow-hidden pb-12 px-3 -mx-3">
              <motion.div
                key={printKey}
                initial={{ y: "-102%", x: 0 }}
                animate={{
                  y: [
                    "-102%",
                    "-84%",
                    "-82%",
                    "-62%",
                    "-60%",
                    "-38%",
                    "-36%",
                    "-14%",
                    "-12%",
                    "0%",
                  ],
                  x: [0, -0.6, 0.5, -0.5, 0.4, -0.5, 0.4, -0.3, 0.2, 0],
                }}
                transition={{
                  duration: 2.25,
                  times: [0, 0.14, 0.19, 0.36, 0.41, 0.6, 0.65, 0.82, 0.87, 1],
                  ease: "linear",
                }}
                style={{
                  background:
                    "linear-gradient(180deg, #bdbcb8 0px, #dfdeda 7px, #ffffff 19px, #faf9f5 36px, #faf9f5 100%)",
                }}
                className="relative w-full text-[#141414] shadow-[0_22px_42px_rgba(0,0,0,0.24),0_4px_12px_rgba(0,0,0,0.12)] border-x border-black/10 pb-8 pt-2.5 flex flex-col items-center"
              >
                {/* Top Cylindrical Slot Shadow (Simulates paper curving out of the dark slot over the roller) */}
                <div
                  className="pointer-events-none absolute top-0 inset-x-0 h-7 z-20"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.16) 35%, rgba(255,255,255,0.65) 72%, transparent 100%)",
                  }}
                />

                {/* Subtle thermal paper grain overlay */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-multiply"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                  }}
                />

                {/* Top Peek Barcode (Just underneath the metal dispenser lip, matching reference photo) */}
                <div className="w-full px-6 flex flex-col items-center mb-3 opacity-85 relative z-10">
                  <div className="flex h-3.5 w-full justify-between items-stretch gap-[1.5px] overflow-hidden">
                    {TOP_PEEK_BARCODE.map((w, i) => (
                      <div
                        key={i}
                        className={i % 2 === 0 ? "bg-[#181818]" : "bg-transparent"}
                        style={{ flexGrow: w }}
                      />
                    ))}
                  </div>
                </div>

                {/* GIANT CONDENSED HEADLINE */}
                <div className="px-5 text-center flex flex-col items-center mt-1 relative z-10">
                  <h2 className="font-receipt-condensed font-bold text-[44px] leading-[0.88] tracking-[-0.02em] text-[#121212] uppercase scale-y-110">
                    BERRY
                    <br />
                    GOOD!
                  </h2>
                  <p className="font-sans font-extrabold text-[11px] tracking-[0.06em] mt-2.5 uppercase text-[#161616]">
                    Have a BerryCola day!
                  </p>
                </div>

                {/* Double-bar Divider */}
                <div className="w-full px-4 text-center font-receipt-mono text-[10px] text-[#333] tracking-[0.08em] my-2.5 overflow-hidden whitespace-nowrap">
                  ====================================
                </div>

                {/* Order & Customer Metadata */}
                <div className="px-5 w-full font-receipt-mono text-[10.5px] leading-[1.45] text-[#181818]">
                  <p className="text-center uppercase font-bold break-words whitespace-normal">
                    {customerDisplayName} · [ORDER #{receiptOrderId}]
                  </p>
                  <p className="text-center uppercase text-[10px] text-[#333]">
                    {formattedDateDots} {formattedTime} (IST)
                  </p>
                  {customerAddressLine && (
                    <p className="text-center uppercase text-[9.5px] text-[#444] mt-0.5 break-words whitespace-normal leading-relaxed">
                      SHIP TO: {customerAddressLine}
                    </p>
                  )}

                  <div className="w-full text-center text-[#444] tracking-[0.08em] overflow-hidden whitespace-nowrap my-2">
                    ------------------------------------
                  </div>

                  {/* Line Items */}
                  {displayItems.length === 0 ? (
                    <div className="py-3 text-center text-[#555]">
                      <p className="uppercase font-bold">NO ITEMS IN BAG YET</p>
                      <p className="text-[9.5px] mt-0.5">
                        Add charms from the shop to print your order
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-0.5">
                      {displayItems.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-baseline justify-between gap-2 text-[10.5px]"
                        >
                          <span className="min-w-0 uppercase font-bold break-words whitespace-normal">
                            {item.name}
                            {item.variantLabel ? ` (${item.variantLabel})` : ""}
                          </span>
                          <div className="flex items-baseline gap-2.5 shrink-0">
                            <span className="uppercase">X {item.qty}</span>
                            <span className="font-bold min-w-[44px] text-right">
                              ₹{(item.unitPrice * item.qty).toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="w-full text-center text-[#444] tracking-[0.08em] overflow-hidden whitespace-nowrap my-2">
                    ------------------------------------
                  </div>

                  {/* Totals Block */}
                  <div className="space-y-1 text-[10.5px]">
                    <div className="flex justify-between"><span>ITEMS</span><span>₹{rawSubtotal.toLocaleString("en-IN")}</span></div>
                    {discountAmount > 0 && <div className="flex justify-between"><span>DISCOUNT</span><span>-₹{discountAmount.toLocaleString("en-IN")}</span></div>}
                    <div className="flex justify-between"><span>{activeShippingMethod === "express" ? "EXPRESS SHIPPING" : "STANDARD SHIPPING"}</span><span>{shippingFee === 0 ? "FREE" : `₹${shippingFee.toLocaleString("en-IN")}`}</span></div>
                    {processingFee > 0 && <div className="flex justify-between"><span>PAYMENT FEE</span><span>₹{processingFee.toLocaleString("en-IN")}</span></div>}
                    <div className="flex justify-between items-baseline font-bold text-[12px]">
                      <span>TOTAL</span>
                      <span>₹{finalTotal.toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>

                {/* TILTED PRODUCT IMAGE IN THE CENTER OF THE RECEIPT */}
                <div className="w-full flex justify-center items-center my-6 px-6 relative">
                  <div className="relative group">
                    <img
                      src={heroImage}
                      alt="BerryCola Charm"
                      className="h-32 w-28 object-cover rounded-[3px] bg-white p-1.5 border border-black/15 shadow-[0_10px_20px_rgba(0,0,0,0.22)] -rotate-12 transition-transform duration-300 group-hover:-rotate-6"
                    />
                    {displayItems.length > 1 && (
                      <span className="absolute -bottom-2 -right-3 px-2 py-0.5 rounded-full bg-[#181818] text-[#faf9f5] font-receipt-mono text-[9px] font-bold  shadow">
                        +{displayItems.length - 1} MORE
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Dashed Divider */}
                <div className="w-full px-4 text-center font-receipt-mono text-[10px] text-[#444] tracking-[0.08em] mb-2 overflow-hidden whitespace-nowrap">
                  ------------------------------------
                </div>

                {/* Bottom Date Stamp + Tall Barcode + Official Footer */}
                <div className="px-6 w-full flex flex-col items-center">
                  <p className="font-receipt-mono text-[9.5px] tracking-[0.14em] text-center text-[#222] mb-2.5">
                    ######## {formattedDateDots} ########
                  </p>

                  {/* High-contrast vertical barcode */}
                  <div className="flex h-12 w-full justify-between items-stretch gap-[1.5px] px-1 mb-2">
                    {BARCODE_PATTERN.map((width, i) => (
                      <div
                        key={i}
                        className={i % 2 === 0 ? "bg-[#141414]" : "bg-transparent"}
                        style={{ flexGrow: width }}
                      />
                    ))}
                  </div>

                  <p className="font-receipt-mono text-[9.5px] text-center text-[#333] ">
                    {completedOrder
                      ? `'Thank You' Order #${completedOrder.id.slice(0, 8).toUpperCase()}`
                      : `'BerryCola' Official Receipt`}
                  </p>
                </div>

                {/* Serrated Thermal Tear-Off Teeth at Bottom Edge */}
                <div
                  className="pointer-events-none absolute -bottom-[7px] inset-x-0 h-[8px]"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 5px 8px, transparent 5px, #faf9f5 5.5px)",
                    backgroundSize: "10px 8px",
                  }}
                />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      </>}

      {orderError && <div className="relative z-30 max-w-md mx-auto mb-4 px-4"><p className="bg-cola-red/10 border-2 border-cola-red text-cola-red text-xs font-bold px-4 py-2.5 rounded-xl text-center">{orderError}</p></div>}

      <section className="relative z-30 w-full max-w-[380px] mx-auto mt-7 mb-8 px-4" aria-labelledby="checkout-payment-title">
        <div className="rounded-[3px] border-2 border-[#1e1a18] bg-[#faf9f5] p-5 sm:p-6 shadow-[0_8px_20px_rgba(0,0,0,0.15)] text-[#141414]">
          <div className="border-b border-dashed border-black/25 pb-3">
            <p className="font-receipt-mono text-[10px] uppercase tracking-[0.2em] text-black/55">BerryCola · Checkout</p>
            <h1 id="checkout-payment-title" className="font-receipt-condensed text-2xl uppercase tracking-wide mt-1">Delivery &amp; payment</h1>
          </div>
          {!completedOrder && savedAddresses.length > 0 && (
            <fieldset className="mt-4 space-y-2">
              <legend className="mb-2 font-receipt-mono text-[10px] font-bold uppercase tracking-wide text-black/70">Saved addresses</legend>
              {savedAddresses.map((address, index) => {
                const id = address.id ?? `saved-${index}`;
                return <label key={id} className={`block cursor-pointer border p-3 ${!addAddress && (selectedAddressId === id || (!selectedAddressId && index === 0)) ? "border-cola-red bg-cola-red/5" : "border-black/20 bg-white"}`}>
                  <input type="radio" name="delivery-address" checked={!addAddress && (selectedAddressId === id || (!selectedAddressId && index === 0))} onChange={() => { setSelectedAddressId(id); setAddAddress(false); }} className="mr-2 accent-[#9e0821]" />
                  <span className="text-sm font-bold">{address.label || (index === 0 ? "Saved address" : `Address ${index + 1}`)}</span>
                  <span className="block pl-6 text-xs text-black/65">{[address.address, address.city, address.state, address.pincode].filter(Boolean).join(", ")}</span>
                </label>;
              })}
            </fieldset>
          )}
          {!completedOrder && <button type="button" onClick={() => setAddAddress((value) => !value)} className="mt-3 text-xs font-bold text-cola-red underline underline-offset-2">{addAddress ? "Use a saved address" : "+ Add a new address"}</button>}
          {!completedOrder && addAddress && <div className="mt-3 space-y-2">
            <input ref={mapsAddressInputRef} aria-label="Street address" placeholder="Search address with Google Maps" value={newAddress.address} onChange={(event) => setNewAddress({ ...newAddress, address: event.target.value })} className="w-full border border-black/25 bg-white px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="City" placeholder="City" value={newAddress.city} onChange={(event) => setNewAddress({ ...newAddress, city: event.target.value })} className="border border-black/25 bg-white px-3 py-2 text-sm" />
              <input aria-label="State" placeholder="State" value={newAddress.state} onChange={(event) => setNewAddress({ ...newAddress, state: event.target.value })} className="border border-black/25 bg-white px-3 py-2 text-sm" />
              <input aria-label="PIN code" inputMode="numeric" placeholder="PIN code" value={newAddress.pincode} onChange={(event) => setNewAddress({ ...newAddress, pincode: event.target.value })} className="border border-black/25 bg-white px-3 py-2 text-sm" />
              {!import.meta.env.VITE_GOOGLE_MAPS_API_KEY && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([newAddress.address, newAddress.city].filter(Boolean).join(", ") || "India")}`} target="_blank" rel="noreferrer" className="flex items-center justify-center border border-black/25 bg-white px-2 py-2 text-center text-xs font-bold text-cola-red">Find on Google Maps ↗</a>}
            </div>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} />Save this address to my profile</label>
            <p className="text-[11px] text-black/55">Use Maps to confirm the address, then enter the full delivery address and PIN code here.</p>
          </div>}
          <label htmlFor="customer-order-note" className="block mt-4 mb-1.5 font-receipt-mono text-[10px] font-bold uppercase tracking-wide text-black/70">
            Note for the BerryCola team <span className="normal-case font-normal">(optional)</span>
          </label>
          <textarea
            id="customer-order-note"
            value={customerNote}
            onChange={(event) => setCustomerNote(event.target.value)}
            maxLength={2000}
            rows={3}
            disabled={Boolean(completedOrder)}
            placeholder="Gift message, customization request, delivery instructions…"
            className="w-full resize-y rounded-sm border border-black/25 bg-white px-3 py-2.5 text-sm text-[#141414] outline-none focus:border-cola-red disabled:opacity-60"
          />
          {!completedOrder && (
            <fieldset className="mt-4">
              <legend className="mb-2 font-receipt-mono text-[10px] font-bold uppercase tracking-wide text-black/70">Choose shipping</legend>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["standard", "Standard", shippingOptions.freeShippingThreshold > 0 && rawSubtotal >= shippingOptions.freeShippingThreshold ? 0 : shippingOptions.standard],
                  ["express", "Express", shippingOptions.express],
                ] as const).map(([method, label, price]) => (
                  <label key={method} className={`cursor-pointer border p-3 transition-colors ${shippingMethod === method ? "border-cola-red bg-cola-red/5" : "border-black/20 bg-white"}`}>
                    <input type="radio" name="shipping-method" value={method} checked={shippingMethod === method} onChange={() => setShippingMethod(method)} className="sr-only" />
                    <span className="block text-sm font-bold text-[#141414]">{label}</span>
                    <span className="mt-0.5 block text-xs text-black/60">{price === 0 ? "Free" : `₹${price}`} · {method === "standard" ? "Regular delivery" : "Faster delivery"}</span>
                  </label>
                ))}
              </div>
              <div className="mt-4 space-y-1 font-receipt-mono text-xs text-black/75">
                <div className="flex justify-between gap-4"><span>Items</span><span>₹{rawSubtotal.toLocaleString("en-IN")}</span></div>
                {discountAmount > 0 && <div className="flex justify-between gap-4 text-emerald-800"><span>Discount</span><span>−₹{discountAmount.toLocaleString("en-IN")}</span></div>}
                <div className="flex justify-between gap-4"><span>{shippingMethod === "express" ? "Express shipping" : "Standard shipping"}</span><span>{configuredShippingFee === 0 ? "Free" : `₹${configuredShippingFee.toLocaleString("en-IN")}`}</span></div>
                {processingFee > 0 && <div className="flex justify-between gap-4"><span>Payment processing fee</span><span>₹{processingFee.toLocaleString("en-IN")}</span></div>}
                <div className="flex justify-between gap-4 border-t border-dashed border-black/25 pt-2 text-sm font-bold text-[#141414]"><span>Total</span><span>₹{finalTotal.toLocaleString("en-IN")}</span></div>
              </div>
            </fieldset>
          )}
          {completedOrder ? (
            <div className="mt-4 border border-emerald-700/30 bg-emerald-50 p-3 text-sm text-emerald-950">
              Payment received for order #{completedOrder.id.slice(0, 8).toUpperCase()}. Your order is awaiting admin approval.
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleProceedToPayment}
                disabled={!liveItems.length || isPlacingOrder}
                className="mt-5 w-full border-2 border-[#1e1a18] bg-cola-red px-5 py-3 font-receipt-mono text-xs font-bold uppercase tracking-[0.12em] text-[#fbf5e9] shadow-[0_3px_0_#1e1a18] transition-colors hover:bg-[#b81d1d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPlacingOrder ? "Preparing order…" : "Continue to payment"}
              </button>
              <p className="mt-3 text-center font-receipt-mono text-[10px] text-black/55">
                Your order is checked against live prices and stock before payment.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

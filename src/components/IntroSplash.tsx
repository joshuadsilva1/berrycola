import { useEffect, useRef, useState } from "react";
import { motion, type Transition } from "framer-motion";
import canClosed from "../assets/coke-closed.webp";
import canOpened from "../assets/coke-opened.webp";
import popSound from "../assets/coke-opening.mp3";
import fairyCharm from "../assets/charizard charm new.webp";
import batmanCharm from "../assets/batman and batfairy.webp";
import marlboroCharm from "../assets/gacha pouch.webp";
import skullDiceCharm from "../assets/lip bam charm.webp";

interface IntroSplashProps {
  onFinish: () => void;
  onUnlockSound?: () => void;
}

type Phase = "waiting" | "shaking" | "opened" | "zooming" | "exiting";

const SHAKE_MS = 1550;
const POP_MS = 1250;
const ZOOM_MS = 850;
const EXIT_MS = 850;


// a couple of quick direction reversals, like someone actually gripping and
// rattling the can before cracking it.
const SHAKE_ROTATE = [0, -9, 7, -15, 12, -6, 10, -16, 9, -5, 6, -2, 0];
const SHAKE_X = [0, -5, 4, -7, 6, -4, 5, -6, 3, -3, 2, -1, 0];
const SHAKE_Y = [0, 3, -2, 4, -3, 2, -4, 3, -1, 2, -1, 1, 0];
const SHAKE_TIMES = SHAKE_ROTATE.map((_, i) => i / (SHAKE_ROTATE.length - 1));

const fizzBubbles = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: (Math.random() - 0.5) * 360,
  y: -(140 + Math.random() * 220),
  delay: Math.random() * 0.15,
  scale: 0.5 + Math.random() * 1.0,
}));

// Charms that erupt out of the mouth of the can when it pops open.
// All keyframe arrays use 3 matching steps so Framer Motion interpolates cleanly.
const POP_CHARMS = [
  {
    id: "fairy-left",
    src: fairyCharm,
    size: 126,
    midX: -145,
    endX: -280,
    peakY: -185,
    endY: -85,
    rotate: -26,
    delay: 0.0,
  },
  {
    id: "skull-mid-left",
    src: skullDiceCharm,
    size: 118,
    midX: -75,
    endX: -150,
    peakY: -225,
    endY: -160,
    rotate: -14,
    delay: 0.04,
  },
  {
    id: "marlboro-mid-right",
    src: marlboroCharm,
    size: 122,
    midX: 75,
    endX: 150,
    peakY: -225,
    endY: -160,
    rotate: 18,
    delay: 0.03,
  },
  {
    id: "batman-right",
    src: batmanCharm,
    size: 126,
    midX: 145,
    endX: 280,
    peakY: -185,
    endY: -85,
    rotate: 28,
    delay: 0.06,
  },
  {
    id: "fairy-center",
    src: fairyCharm,
    size: 118,
    midX: 0,
    endX: 0,
    peakY: -255,
    endY: -200,
    rotate: 10,
    delay: 0.08,
  },
];

const FLOATING_CHARMS = [
  { src: fairyCharm, label: "fairy", className: "left-[1%] top-[17%] -rotate-12 sm:left-[6%] sm:top-[12%]", delay: 0 },
  { src: batmanCharm, label: "batfairy", className: "right-[0%] top-[15%] rotate-12 sm:right-[5%] sm:top-[11%]", delay: 0.7 },
  { src: marlboroCharm, label: "pouch", className: "bottom-[5%] left-[3%] rotate-6 sm:bottom-[3%] sm:left-[9%]", delay: 1.3 },
  { src: skullDiceCharm, label: "lip balm", className: "bottom-[4%] right-[2%] -rotate-6", delay: 1.9 },
];

export default function IntroSplash({ onFinish, onUnlockSound }: IntroSplashProps) {
  const [phase, setPhase] = useState<Phase>("waiting");
  const [showPrompt, setShowPrompt] = useState(true);
  const [assetsReady, setAssetsReady] = useState(false);
  const [spreadScale, setSpreadScale] = useState(1);
  const [desktopSpread, setDesktopSpread] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const popBufferRef = useRef<AudioBuffer | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finished = useRef(false);
  const started = useRef(false);
  const pendingStart = useRef(false);

  useEffect(() => {
    const sources = [canClosed, canOpened, ...FLOATING_CHARMS.map((charm) => charm.src), ...POP_CHARMS.map((charm) => charm.src)];
    Promise.all(sources.map((src) => new Promise<void>((resolve) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => resolve();
      image.src = src;
      if (image.complete) resolve();
    }))).then(() => setAssetsReady(true));
  }, []);

  useEffect(() => {
    const updateSpread = () => {
      setSpreadScale(Math.min(1, Math.max(0.3, (window.innerWidth - 48) / 720)));
      setDesktopSpread(window.innerWidth >= 768 ? Math.max(1, (window.innerWidth * 0.42 - 70) / 280) : 1);
    };
    updateSpread();
    window.addEventListener("resize", updateSpread);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("resize", updateSpread);
    };
  }, []);

  const startSplash = () => {
    if (phase !== "waiting" || started.current) return;
    started.current = true;

    setPhase("shaking");

    timers.current.push(
      setTimeout(() => {
        setPhase("opened");
        const ctx: AudioContext | undefined = (window as any).__bcSharedAudioCtx;
        if (ctx && popBufferRef.current && ctx.state === "running") {
          const source = ctx.createBufferSource();
          source.buffer = popBufferRef.current;
          source.connect(ctx.destination);
          source.start(0);
        } else if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.muted = false;
          audioRef.current.play().catch(() => {});
        }
      }, SHAKE_MS),
      setTimeout(() => setPhase("zooming"), SHAKE_MS + POP_MS),
      setTimeout(() => setPhase("exiting"), SHAKE_MS + POP_MS + ZOOM_MS),
      setTimeout(() => finish(), SHAKE_MS + POP_MS + ZOOM_MS + EXIT_MS)
    );
  };

  useEffect(() => {
    if (!assetsReady || !pendingStart.current) return;
    pendingStart.current = false;
    startSplash();
  }, [assetsReady, phase]);

  const handleSplashClick = () => {
    setShowPrompt(false);
    onUnlockSound?.();
    const ctx: AudioContext | undefined = (window as any).__bcSharedAudioCtx;
    if (ctx && !popBufferRef.current) {
      fetch(popSound)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => { popBufferRef.current = buffer; })
        .catch(() => {});
    }
    if (phase === "waiting") {
      if (assetsReady) startSplash();
      else pendingStart.current = true;
    }
  };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onUnlockSound?.();
    onFinish();
  };

  const opened = phase === "opened" || phase === "zooming" || phase === "exiting";
  const zoomed = phase === "zooming" || phase === "exiting";

  const canAnimate = () => {
    if (phase === "waiting") {
      return { rotate: 0, x: 0, y: 0, scale: 1 };
    }
    if (phase === "shaking") {
      return { rotate: SHAKE_ROTATE, x: SHAKE_X, y: SHAKE_Y, scale: 1 };
    }
    if (phase === "opened") {
      return { rotate: 0, x: 0, y: 0, scale: [1, 1.12, 1.05] };
    }
    return { rotate: 0, x: 0, y: 50, scale: 2.1 };
  };

  const canTransition = (): Transition => {
    if (phase === "waiting") {
      return { duration: 0 };
    }
    if (phase === "shaking") {
      return { duration: SHAKE_MS / 1000, ease: "easeInOut", times: SHAKE_TIMES };
    }
    if (phase === "opened") {
      return { duration: 0.35, ease: "easeOut" };
    }
    return { duration: ZOOM_MS / 1000, ease: [0.5, 0, 0.3, 1] };
  };

  return (
    <motion.div
      onClick={handleSplashClick}
      className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden select-none"
      style={{ background: "#fbf5e9" }}
      initial={{ clipPath: "circle(150% at 50% 50%)" }}
      animate={{ clipPath: phase === "exiting" ? "circle(0% at 50% 50%)" : "circle(150% at 50% 50%)" }}
      transition={{ duration: EXIT_MS / 1000, ease: [0.76, 0, 0.24, 1] }}
    >
      <audio ref={audioRef} src={popSound} preload="auto" />

      <div className="relative flex h-[min(110vw,480px)] w-[min(88vw,380px)] shrink-0 items-center justify-center sm:h-[430px] sm:w-[500px]">
        <motion.div
          className="relative w-full h-full z-10"
          style={{ transformOrigin: zoomed ? "50% 75%" : "50% 95%" }}
          animate={canAnimate()}
          transition={canTransition()}
        >
          <img
            src={canClosed}
            alt="BerryCola Can"
            className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_25px_45px_rgba(0,0,0,0.5)]"
            style={{ opacity: opened ? 0 : 1, transition: "opacity 0.15s ease" }}
          />
          <img
            src={canOpened}
            alt="BerryCola"
            className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_25px_45px_rgba(0,0,0,0.5)]"
            style={{ opacity: opened ? 1 : 0, transition: "opacity 0.15s ease" }}
          />
        </motion.div>

        {!opened && FLOATING_CHARMS.map((charm) => (
          <motion.img
            key={charm.label}
            src={charm.src}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute z-20 hidden h-[clamp(70px,20vw,116px)] w-[clamp(70px,20vw,116px)] object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.28)] sm:block ${charm.className}`}
            animate={phase === "waiting" ? { y: 0, rotate: 0 } : { y: [0, -8, 0], rotate: [0, 4, 0] }}
            transition={{ duration: phase === "waiting" ? 0 : 3.4, repeat: phase === "waiting" ? 0 : Infinity, ease: "easeInOut", delay: charm.delay }}
          />
        ))}

        {!opened && FLOATING_CHARMS.map((charm) => (
          <motion.img
            key={`mobile-${charm.label}`}
            src={charm.src}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute z-20 h-[clamp(66px,19vw,88px)] w-[clamp(66px,19vw,88px)] object-contain drop-shadow-[0_7px_10px_rgba(0,0,0,0.28)] sm:hidden ${charm.className}`}
            animate={phase === "waiting" ? { y: 0, rotate: 0 } : { y: [0, -7, 0], rotate: [0, 4, 0] }}
            transition={{ duration: phase === "waiting" ? 0 : 3.4, repeat: phase === "waiting" ? 0 : Infinity, ease: "easeInOut", delay: charm.delay }}
          />
        ))}

        {/* Charms & Fizz Erupting Out of the Can Opening on Pop (z-30 so always visible in front of can) */}
        {opened && (
        <div className="absolute pointer-events-none z-30" style={{ left: "50%", top: "24%" }}>
            {fizzBubbles.map((b) => (
              <motion.span
                key={b.id}
                className="absolute rounded-full bg-cream/85"
                style={{ width: 9 * b.scale * spreadScale, height: 9 * b.scale * spreadScale }}
                initial={{ opacity: 0, x: 0, y: 0 }}
                animate={{ opacity: [0, 1, 0], x: b.x * spreadScale, y: b.y * spreadScale }}
                transition={{ duration: 1.1, delay: b.delay, ease: "easeOut" }}
              />
            ))}

            {POP_CHARMS.map((charm) => (
              (() => {
                const size = charm.size * spreadScale;
                return (
                  <motion.img
                    key={charm.id}
                    src={charm.src}
                    alt=""
                    style={{
                      width: size,
                      height: size,
                      marginLeft: -size / 2,
                      marginTop: -size / 2,
                    }}
                    className="absolute object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.55)]"
                    initial={{ opacity: 0, x: 0, y: 30 * spreadScale, scale: 0.1, rotate: 0 }}
                    animate={{
                      opacity: [0, 1, 1],
                      x: [0, charm.midX * spreadScale * desktopSpread, charm.endX * spreadScale * desktopSpread],
                      y: [30 * spreadScale, charm.peakY * spreadScale, charm.endY * spreadScale],
                      scale: [0.1, 1.18, 1.0],
                      rotate: [0, charm.rotate * 0.65, charm.rotate],
                    }}
                    transition={{
                      duration: 1.15,
                      delay: charm.delay,
                      times: [0, 0.48, 1],
                      ease: "easeOut",
                    }}
                  />
                );
              })()
            ))}

            <motion.span
              className="absolute rounded-full border-2"
              style={{ borderColor: "#fffffe", width: 26 * spreadScale, height: 26 * spreadScale, left: -13 * spreadScale, top: -13 * spreadScale }}
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 14, opacity: 0 }}
              transition={{ duration: 0.75, ease: "easeOut" }}
            />
          </div>
        )}
      </div>

      {showPrompt && phase !== "exiting" && (
        <p className="z-30 mt-6 font-sans text-sm font-medium uppercase tracking-[0.25em] text-espresso/80">
          {assetsReady ? "Tap anywhere to hear the pop" : "Getting the splash ready…"}
        </p>
      )}
    </motion.div>
  );
}

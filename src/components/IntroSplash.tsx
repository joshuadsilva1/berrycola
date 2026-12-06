import { useEffect, useRef, useState } from "react";
import { motion, type Transition } from "framer-motion";
import Matter from "matter-js";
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

const SHAKE_MS = 800;
// Extended slightly so you see the full high arc + multiple floor bounces
const POP_MS = 4000;
const ZOOM_MS = 1250;
const EXIT_MS = 1250;

const SHAKE_ROTATE = [0, -9, 7, -15, 12, -6, 10, -16, 9, -5, 6, -2, 0];
const SHAKE_X = [0, -5, 4, -7, 6, -4, 5, -6, 3, -3, 2, -1, 0];
const SHAKE_Y = [0, 3, -2, 4, -3, 2, -4, 3, -1, 2, -1, 1, 0];
const SHAKE_TIMES = SHAKE_ROTATE.map(
  (_, i) => i / (SHAKE_ROTATE.length - 1)
);

interface CharmConfig {
  id: string;
  src: string;
  size: number;
  heightRatio: number; // 0..1 fraction of available sky above the can mouth
  vx: number; // horizontal launch speed (px/step)
  spin: number; // initial spin (rad/step)
  restitution: number; // bounciness (0 = dead stop, 0.8 = superball)
  delayMs: number;
}

const POP_CHARMS: CharmConfig[] = [
  {
    id: "fairy-center",
    src: fairyCharm,
    size: 190,
    heightRatio: 0.92,
    vx: 0.4,
    spin: 0.04,
    restitution: 0.76,
    delayMs: 0,
  },
  {
    id: "fairy-left",
    src: fairyCharm,
    size: 190,
    heightRatio: 0.82,
    vx: -4.2,
    spin: -0.07,
    restitution: 0.74,
    delayMs: 45,
  },
  {
    id: "marlboro-mid-right",
    src: marlboroCharm,
    size: 190,
    heightRatio: 0.79,
    vx: 4.2,
    spin: 0.07,
    restitution: 0.73,
    delayMs: 80,
  },
  {
    id: "skull-mid-left",
    src: skullDiceCharm,
    size: 190,
    heightRatio: 0.68,
    vx: -7.1,
    spin: -0.09,
    restitution: 0.78,
    delayMs: 115,
  },
  {
    id: "batman-right",
    src: batmanCharm,
    size: 190,
    heightRatio: 0.65,
    vx: 7.1,
    spin: 0.09,
    restitution: 0.75,
    delayMs: 150,
  },
];

const fizzBubbles = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  midX: (Math.random() - 0.5) * 70,
  endX: (Math.random() - 0.5) * 240,
  peakY: -(150 + Math.random() * 160),
  delay: Math.random() * 0.2,
  scale: 0.5 + Math.random() * 0.9,
}));

export default function IntroSplash({
  onFinish,
  onUnlockSound,
}: IntroSplashProps) {
  const [phase, setPhase] = useState<Phase>("waiting");
  const [showPrompt, setShowPrompt] = useState(true);
  const [assetsReady, setAssetsReady] = useState(false);
  const [spreadScale, setSpreadScale] = useState(1);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const charmImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const popBufferRef = useRef<AudioBuffer | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finished = useRef(false);
  const started = useRef(false);
  const pendingStart = useRef(false);

  useEffect(() => {
    const sources = [
      canClosed,
      canOpened,
      ...POP_CHARMS.map((charm) => charm.src),
    ];

    Promise.all(
      sources.map(
        (src) =>
          new Promise<void>((resolve) => {
            const image = new Image();
            image.onload = () => resolve();
            image.onerror = () => resolve();
            image.src = src;
            if (image.complete) resolve();
          })
      )
    ).then(() => setAssetsReady(true));
  }, []);

  useEffect(() => {
    const updateSpread = () => {
      setSpreadScale(
        Math.min(1, Math.max(0.58, (window.innerWidth - 32) / 560))
      );
    };

    updateSpread();
    window.addEventListener("resize", updateSpread);

    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("resize", updateSpread);
    };
  }, []);

  const opened =
    phase === "opened" ||
    phase === "zooming" ||
    phase === "exiting";

  const zoomed = phase === "zooming" || phase === "exiting";
  const canDropY = 55;
  const originTop = `calc(24% + ${canDropY}px)`;

  // Matter.js real-world rigid-body physics simulation
  useEffect(() => {
    if (!opened) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = stageRef.current?.getBoundingClientRect();

    const mouthX = rect ? rect.left + rect.width / 2 : vw / 2;
    const mouthY = rect
      ? rect.top + rect.height * 0.24 + canDropY
      : vh * 0.38;
    // Floor sits right near the base of the can (clamped inside viewport bottom)
    const floorY = rect
      ? Math.min(vh - 20, rect.bottom + canDropY + 8)
      : vh - 40;

    const gravityY = 1.75;
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: gravityY, scale: 0.001 },
    });

    // Static floor and side walls so keychains bounce like real balls
    const wallThickness = 120;
    const floor = Matter.Bodies.rectangle(
      vw / 2,
      floorY + wallThickness / 2,
      vw * 2,
      wallThickness,
      { isStatic: true, restitution: 0.8, friction: 0.12 }
    );
    const leftWall = Matter.Bodies.rectangle(
      -wallThickness / 2 + 12,
      vh / 2,
      wallThickness,
      vh * 3,
      { isStatic: true, restitution: 0.75, friction: 0.05 }
    );
    const rightWall = Matter.Bodies.rectangle(
      vw + wallThickness / 2 - 12,
      vh / 2,
      wallThickness,
      vh * 3,
      { isStatic: true, restitution: 0.75, friction: 0.05 }
    );

    Matter.Composite.add(engine.world, [floor, leftWall, rightWall]);

    // Acceleration per 60Hz step in Matter.js: gravity.y * gravity.scale * (1000/60)^2
    const stepMs = 1000 / 60;
    const accelPerStep = gravityY * 0.001 * stepMs * stepMs;
    const maxSkyHeight = Math.max(150, mouthY - 68);

    const activeBodies: {
      body: Matter.Body;
      halfSize: number;
      index: number;
    }[] = [];
    const spawnTimers: ReturnType<typeof setTimeout>[] = [];

    POP_CHARMS.forEach((charm, index) => {
      const size = charm.size * spreadScale;
      const halfSize = size / 2;
      // Slightly smaller collider radius than visual PNG padding so edges touch cleanly on bounce
      const radius = halfSize * 0.72;

      const timer = setTimeout(() => {
        const body = Matter.Bodies.circle(mouthX, mouthY + 12, radius, {
          restitution: charm.restitution,
          friction: 0.1,
          frictionAir: 0.0025,
          density: 0.002,
          // Negative group prevents charms from colliding with each other at the exact spawn point
          collisionFilter: { group: -1 },
        });

        // Compute exact upward launch velocity for desired peak height: v = -sqrt(2 * a * h)
        const targetHeight = maxSkyHeight * charm.heightRatio;
        const vy = -Math.sqrt(2 * accelPerStep * targetHeight);

        Matter.Body.setVelocity(body, {
          x: charm.vx * spreadScale,
          y: vy,
        });
        Matter.Body.setAngularVelocity(body, charm.spin);

        Matter.Composite.add(engine.world, body);
        activeBodies.push({ body, halfSize, index });

        const img = charmImgRefs.current[index];
        if (img) {
          img.style.opacity = "1";
        }
      }, charm.delayMs);

      spawnTimers.push(timer);
    });

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const tick = (now: number) => {
      const frameDelta = Math.min(now - lastTime, 50);
      lastTime = now;
      accumulator += frameDelta;

      while (accumulator >= stepMs) {
        Matter.Engine.update(engine, stepMs);
        accumulator -= stepMs;
      }

      for (const { body, halfSize, index } of activeBodies) {
        const img = charmImgRefs.current[index];
        if (!img) continue;
        const x = body.position.x - halfSize;
        const y = body.position.y - halfSize;
        img.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${body.angle}rad)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      spawnTimers.forEach(clearTimeout);
      cancelAnimationFrame(rafId);
      Matter.Composite.clear(engine.world, false);
      Matter.Engine.clear(engine);
    };
  }, [opened, spreadScale]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onUnlockSound?.();
    onFinish();
  };

  const startSplash = () => {
    if (phase !== "waiting" || started.current) return;

    started.current = true;
    setPhase("shaking");

    timers.current.push(
      setTimeout(() => {
        setPhase("opened");

        const ctx: AudioContext | undefined = (window as any)
          .__bcSharedAudioCtx;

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

    const ctx: AudioContext | undefined = (window as any)
      .__bcSharedAudioCtx;

    if (ctx && !popBufferRef.current) {
      fetch(popSound)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          popBufferRef.current = buffer;
        })
        .catch(() => {});
    }

    if (phase === "waiting") {
      if (assetsReady) startSplash();
      else pendingStart.current = true;
    }
  };

  const canAnimate = () => {
    if (phase === "waiting") {
      return { rotate: 0, x: 0, y: 0, scale: 1 };
    }

    if (phase === "shaking") {
      return {
        rotate: SHAKE_ROTATE,
        x: SHAKE_X,
        y: SHAKE_Y,
        scale: 1,
      };
    }

    if (phase === "opened") {
      return { rotate: 0, x: 0, y: canDropY, scale: [1, 1.1, 1.03] };
    }

    return { rotate: 0, x: 0, y: 70, scale: 2.1 };
  };

  const canTransition = (): Transition => {
    if (phase === "waiting") return { duration: 0 };

    if (phase === "shaking") {
      return {
        duration: SHAKE_MS / 1000,
        ease: "easeInOut",
        times: SHAKE_TIMES,
      };
    }

    if (phase === "opened") {
      return { duration: 0.35, ease: "easeOut" };
    }

    return {
      duration: ZOOM_MS / 1000,
      ease: [0.5, 0, 0.3, 1],
    };
  };

  return (
    <motion.div
      onClick={handleSplashClick}
      className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden select-none"
      style={{ background: "#fbf5e9" }}
      initial={{ clipPath: "circle(150% at 50% 50%)" }}
      animate={{
        clipPath:
          phase === "exiting"
            ? "circle(0% at 50% 50%)"
            : "circle(150% at 50% 50%)",
      }}
      transition={{
        duration: EXIT_MS / 1000,
        ease: [0.76, 0, 0.24, 1],
      }}
    >
      <audio ref={audioRef} src={popSound} preload="auto" />

      <div
        ref={stageRef}
        className="relative flex h-[min(110vw,480px)] w-[min(88vw,380px)] shrink-0 items-center justify-center sm:h-[430px] sm:w-[500px]"
      >
        {/* Can */}
        <motion.div
          className="relative z-10 h-full w-full"
          style={{
            transformOrigin: zoomed ? "50% 75%" : "50% 95%",
          }}
          animate={canAnimate()}
          transition={canTransition()}
        >
          <img
            src={canClosed}
            alt="BerryCola Can"
            className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_25px_45px_rgba(0,0,0,0.5)]"
            style={{
              opacity: opened ? 0 : 1,
              transition: "opacity 0.15s ease",
            }}
          />

          <img
            src={canOpened}
            alt="BerryCola"
            className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_25px_45px_rgba(0,0,0,0.5)]"
            style={{
              opacity: opened ? 1 : 0,
              transition: "opacity 0.15s ease",
            }}
          />
        </motion.div>

        {/* Plume, fizz & shockwave at the can mouth */}
        {opened && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-20"
            animate={{
              opacity: zoomed ? 0 : 1,
              scale: zoomed ? 1.15 : 1,
            }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <motion.div
              aria-hidden="true"
              className="absolute rounded-[50%] blur-md"
              style={{
                left: "50%",
                top: originTop,
                width: 140 * spreadScale,
                height: 240 * spreadScale,
                marginLeft: -70 * spreadScale,
                marginTop: -225 * spreadScale,
                transformOrigin: "50% 100%",
                background:
                  "radial-gradient(ellipse at 50% 100%, rgba(255,255,255,.95) 0%, rgba(255,204,130,.82) 30%, rgba(255,119,89,.35) 60%, transparent 78%)",
              }}
              initial={{ opacity: 0, scaleX: 0.25, scaleY: 0.15 }}
              animate={{
                opacity: [0, 0.95, 0],
                scaleX: [0.25, 1.2, 0.7],
                scaleY: [0.15, 1, 0.6],
              }}
              transition={{ duration: 0.95, ease: "easeOut" }}
            />

            {fizzBubbles.map((b) => (
              <motion.span
                key={b.id}
                className="absolute rounded-full bg-[#fff5df]"
                style={{
                  left: "50%",
                  top: originTop,
                  width: 11 * b.scale * spreadScale,
                  height: 11 * b.scale * spreadScale,
                  boxShadow: "0 0 8px rgba(255, 210, 130, 0.8)",
                }}
                initial={{ opacity: 0, x: 0, y: 10, scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0.9, 0],
                  x: [0, b.midX * spreadScale, b.endX * spreadScale],
                  y: [
                    10,
                    b.peakY * spreadScale,
                    (b.peakY + 75) * spreadScale,
                  ],
                  scale: [0.4, 1.1, 0.5],
                }}
                transition={{
                  duration: 1.4,
                  delay: b.delay,
                  times: [0, 0.42, 1],
                  ease: "easeOut",
                }}
              />
            ))}

            <motion.span
              className="absolute rounded-full border-2"
              style={{
                left: "50%",
                top: originTop,
                borderColor: "#fffffe",
                width: 26 * spreadScale,
                height: 26 * spreadScale,
                marginLeft: -13 * spreadScale,
                marginTop: -13 * spreadScale,
              }}
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 12, opacity: 0 }}
              transition={{
                duration: 0.8,
                ease: "easeOut",
              }}
            />
          </motion.div>
        )}
      </div>

      {/* Full-viewport Matter.js physics layer for bouncing keychains */}
      {opened && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-30"
          animate={{
            opacity: zoomed ? 0 : 1,
            scale: zoomed ? 1.15 : 1,
          }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          {POP_CHARMS.map((charm, index) => {
            const size = charm.size * spreadScale;
            return (
              <img
                key={charm.id}
                ref={(el) => {
                  charmImgRefs.current[index] = el;
                }}
                src={charm.src}
                alt=""
                style={{
                  left: 0,
                  top: 0,
                  width: size,
                  height: size,
                  maxWidth: "none",
                  opacity: 0,
                  willChange: "transform",
                }}
                className="absolute object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.42)]"
              />
            );
          })}
        </motion.div>
      )}

      {showPrompt && phase !== "exiting" && (
        <p className="z-30 mt-2 px-4 text-center font-sans text-sm font-medium uppercase tracking-[0.25em] text-espresso/80">
          {assetsReady
            ? "Tap anywhere to hear the pop"
            : "Getting the splash ready…"}
        </p>
      )}
    </motion.div>
  );
}
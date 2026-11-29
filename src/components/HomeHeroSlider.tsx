import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Slide } from "../lib/api";

function slideWidthClass(ratio: number) {
  if (ratio < 0.8) return "w-[min(62vw,420px)] sm:w-[min(38vw,460px)]";
  if (ratio < 1.2) return "w-[min(70vw,560px)] sm:w-[min(48vw,650px)]";
  return "w-[min(72vw,900px)] sm:w-[min(66vw,960px)]";
}

export default function HomeHeroSlider({ slides }: { slides: Slide[] }) {
  const visibleSlides = slides.filter((slide) => slide.imageUrl);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [ratios, setRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, visibleSlides.length - 1)));
  }, [visibleSlides.length]);

  useEffect(() => {
    if (visibleSlides.length < 2) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setIndex((current) => (current + 1) % visibleSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [visibleSlides.length]);

  const goTo = (next: number) => {
    const normalized = (next + visibleSlides.length) % visibleSlides.length;
    setDirection(normalized === index ? 1 : normalized > index ? 1 : -1);
    setIndex(normalized);
  };

  const recordRatio = (url: string, image: HTMLImageElement) => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    setRatios((current) => current[url] === ratio ? current : { ...current, [url]: ratio });
  };

  const current = visibleSlides[index];
  const ratio = current ? ratios[current.imageUrl] ?? 16 / 9 : 16 / 9;
  const previous = visibleSlides[(index - 1 + visibleSlides.length) % visibleSlides.length];
  const next = visibleSlides[(index + 1) % visibleSlides.length];

  const mainImage = current ? (
    <div className="relative h-full w-full overflow-hidden rounded-[1.6rem] bg-[#fbf5e9] sm:rounded-[2.25rem]">
      <img
        src={current.imageUrl}
        alt={current.title || "BerryCola featured collection"}
        onLoad={(event) => recordRatio(current.imageUrl, event.currentTarget)}
        className="h-full w-full object-contain"
      />
      {current.title && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1e1a18]/75 to-transparent px-5 pb-5 pt-16 sm:px-8 sm:pb-7">
          <p className="font-display text-xl text-white drop-shadow sm:text-3xl">{current.title}</p>
        </div>
      )}
    </div>
  ) : (
    <div className="flex h-full w-full items-center justify-center rounded-[1.6rem] bg-gradient-to-br from-[#fbe9e4] to-[#fffdf9] px-6 text-center sm:rounded-[2.25rem]">
      <p className="max-w-sm font-display text-2xl text-espresso sm:text-4xl">Small charms. Big statements.</p>
    </div>
  );

  const linkedMainImage = current?.link ? (
    current.link.startsWith("/") ? (
      <Link to={current.link} aria-label={current.title || "Explore this collection"} className="block h-full w-full">
        {mainImage}
      </Link>
    ) : (
      <a href={current.link} aria-label={current.title || "Explore this collection"} className="block h-full w-full">
        {mainImage}
      </a>
    )
  ) : mainImage;

  return (
    <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
      <div className="relative flex min-h-20 items-center justify-center overflow-visible py-5 sm:py-8">
        {visibleSlides.length > 1 && previous && (
          <AnimatePresence initial={false} mode="wait">
            <motion.button
              key={previous.imageUrl}
              type="button"
              aria-label="Show previous homepage slide"
              onClick={() => goTo(index - 1)}
              initial={{ opacity: 0, x: direction * 24, scale: 0.97 }}
              animate={{ opacity: 0.62, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction * -24, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-0 top-1/2 z-0 h-auto w-[22%] -translate-y-1/2 overflow-hidden rounded-2xl border-2 border-[#1e1a18]/60 bg-[#fbf5e9] shadow-[0_4px_0_rgba(30,26,24,0.6)] sm:rounded-3xl"
              style={{ aspectRatio: String(ratios[previous.imageUrl] ?? 4 / 3) }}
            >
              <img
                src={previous.imageUrl}
                alt=""
                aria-hidden="true"
                onLoad={(event) => recordRatio(previous.imageUrl, event.currentTarget)}
                className="h-full w-full rounded-[inherit] object-cover"
              />
            </motion.button>
          </AnimatePresence>
        )}

        <motion.div
          layout
          transition={{ layout: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
          className={`relative z-10 shrink-0 overflow-visible rounded-[1.9rem] border-2 border-[#1e1a18] bg-[#fbf5e9] shadow-[0_6px_0_#1e1a18] sm:rounded-[2.75rem] sm:shadow-[0_8px_0_#1e1a18] ${slideWidthClass(ratio)}`}
          style={{ aspectRatio: String(ratio) }}
        >
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={index}
              custom={direction}
              className="absolute inset-0 overflow-hidden rounded-[inherit]"
              initial={{ opacity: 0, x: direction * 70, scale: 0.985, filter: "blur(3px)" }}
              animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: direction * -70, scale: 0.985, filter: "blur(3px)" }}
              transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
            >
              {linkedMainImage}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {visibleSlides.length > 1 && next && (
          <AnimatePresence initial={false} mode="wait">
            <motion.button
              key={next.imageUrl}
              type="button"
              aria-label="Show next homepage slide"
              onClick={() => goTo(index + 1)}
              initial={{ opacity: 0, x: direction * -24, scale: 0.97 }}
              animate={{ opacity: 0.62, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction * 24, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-1/2 z-0 h-auto w-[22%] -translate-y-1/2 overflow-hidden rounded-2xl border-2 border-[#1e1a18]/60 bg-[#fbf5e9] shadow-[0_4px_0_rgba(30,26,24,0.6)] sm:rounded-3xl"
              style={{ aspectRatio: String(ratios[next.imageUrl] ?? 4 / 3) }}
            >
              <img
                src={next.imageUrl}
                alt=""
                aria-hidden="true"
                onLoad={(event) => recordRatio(next.imageUrl, event.currentTarget)}
                className="h-full w-full rounded-[inherit] object-cover"
              />
            </motion.button>
          </AnimatePresence>
        )}

        {visibleSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous homepage slide"
              onClick={() => goTo(index - 1)}
              className="absolute left-[7%] top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#1e1a18] bg-[#fbf5e9] text-espresso shadow-[0_3px_0_#1e1a18] sm:left-[14%] sm:h-12 sm:w-12"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label="Next homepage slide"
              onClick={() => goTo(index + 1)}
              className="absolute right-[7%] top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#1e1a18] bg-[#fbf5e9] text-espresso shadow-[0_3px_0_#1e1a18] sm:right-[14%] sm:h-12 sm:w-12"
            >
              <ChevronRight size={20} />
            </button>
            <div className="absolute bottom-0 left-1/2 z-20 flex -translate-x-1/2 gap-2" aria-label="Homepage slides">
              {visibleSlides.map((slide, i) => (
                <button
                  key={`${slide.imageUrl}-${i}`}
                  type="button"
                  aria-label={`Show slide ${i + 1}`}
                  aria-current={index === i}
                  onClick={() => goTo(i)}
                  className={`h-2.5 rounded-full border border-[#1e1a18] transition-all ${index === i ? "w-7 bg-cola-red" : "w-2.5 bg-[#fbf5e9]"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Slide } from "../lib/api";

export default function HomeHeroSlider({ slides }: { slides: Slide[] }) {
  const visibleSlides = slides.filter((slide) => slide.imageUrl);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const slideSourcesKey = visibleSlides.map((slide) => slide.imageUrl).join("\n");

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(visibleSlides.length - 1, 0)));
  }, [visibleSlides.length]);

  useEffect(() => {
    if (!visibleSlides.length) return;
    const indices = [index, (index - 1 + visibleSlides.length) % visibleSlides.length, (index + 1) % visibleSlides.length];
    const sources = [...new Set(indices.map((i) => visibleSlides[i]?.imageUrl).filter((url): url is string => Boolean(url)))];
    sources.forEach((src) => {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
    });
  }, [index, slideSourcesKey]);

  const goTo = (next: number) => {
    if (visibleSlides.length < 2) return;
    const normalized = (next + visibleSlides.length) % visibleSlides.length;
    setDirection(next >= index ? 1 : -1);
    setIndex(normalized);
  };

  const current = visibleSlides[index];
  const previous = visibleSlides[(index - 1 + visibleSlides.length) % visibleSlides.length];
  const next = visibleSlides[(index + 1) % visibleSlides.length];

  const renderSlide = (slide: (typeof visibleSlides)[number], isMain = false) => {
    const image = (
      <div className="relative h-full w-full overflow-hidden rounded-[inherit] bg-[#fbf5e9]">
        <img
          src={slide.imageUrl}
          alt={isMain ? slide.title || "BerryCola featured collection" : ""}
          aria-hidden={!isMain}
          loading="eager"
          decoding="async"
          fetchPriority={isMain ? "high" : "low"}
          className={`h-full w-full object-cover ${isMain ? "object-contain" : "object-cover"}`}
        />
        {isMain && slide.title && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1e1a18]/75 to-transparent px-4 pb-4 pt-12 sm:px-8 sm:pb-7">
            <p className="font-display text-lg text-white drop-shadow sm:text-3xl">{slide.title}</p>
          </div>
        )}
      </div>
    );

    if (!isMain || !slide.link) return image;
    return slide.link.startsWith("/") ? (
      <Link to={slide.link} aria-label={slide.title || "Explore this collection"} className="block h-full w-full">
        {image}
      </Link>
    ) : (
      <a href={slide.link} aria-label={slide.title || "Explore this collection"} className="block h-full w-full">
        {image}
      </a>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-7xl px-5 sm:px-8"
    >
      <div className="relative flex items-center justify-center overflow-visible py-8 sm:py-12">
        {visibleSlides.length > 1 && previous && (
          <motion.button
            type="button"
            aria-label="Show previous homepage slide"
            onClick={() => goTo(index - 1)}
            className="absolute left-[-1%] z-0 hidden aspect-video w-[19%] overflow-hidden rounded-2xl border-2 border-[#1e1a18]/60 bg-[#fbf5e9] opacity-75 shadow-[0_4px_0_rgba(30,26,24,0.6)] transition-opacity hover:opacity-100 sm:block sm:rounded-3xl"
            animate={{ x: 0, opacity: 0.75 }}
            whileTap={{ scale: 0.97 }}
          >
            {renderSlide(previous)}
          </motion.button>
        )}

        <div className="relative z-10 aspect-video w-full shrink-0 overflow-hidden rounded-[1.5rem] border-2 border-[#1e1a18] bg-[#fbf5e9] shadow-[0_6px_0_#1e1a18] sm:w-[76%] sm:rounded-[2.5rem] sm:shadow-[0_8px_0_#1e1a18]">
          <AnimatePresence initial={false} mode="wait" custom={direction}>
            <motion.div
              key={current?.imageUrl ?? "fallback"}
              custom={direction}
              className="absolute inset-0 overflow-hidden rounded-[inherit]"
              initial={{ opacity: 0, x: direction * 34, scale: 0.99 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction * -34, scale: 0.99 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              {current ? renderSlide(current, true) : (
                <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#fbe9e4] to-[#fffdf9] px-6 text-center">
                  <p className="max-w-sm font-display text-xl text-espresso sm:text-4xl">Small charms. Big statements.</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {visibleSlides.length > 1 && next && (
          <motion.button
            type="button"
            aria-label="Show next homepage slide"
            onClick={() => goTo(index + 1)}
            className="absolute right-[-1%] z-0 hidden aspect-video w-[19%] overflow-hidden rounded-2xl border-2 border-[#1e1a18]/60 bg-[#fbf5e9] opacity-75 shadow-[0_4px_0_rgba(30,26,24,0.6)] transition-opacity hover:opacity-100 sm:block sm:rounded-3xl"
            animate={{ x: 0, opacity: 0.75 }}
            whileTap={{ scale: 0.97 }}
          >
            {renderSlide(next)}
          </motion.button>
        )}

        {visibleSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Show previous homepage slide"
              onClick={() => goTo(index - 1)}
              className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#1e1a18] bg-[#fbf5e9]/95 text-espresso shadow-[0_3px_0_#1e1a18] transition-colors hover:text-cola-red sm:hidden"
            >
              <ChevronLeft size={21} />
            </button>
            <button
              type="button"
              aria-label="Show next homepage slide"
              onClick={() => goTo(index + 1)}
              className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#1e1a18] bg-[#fbf5e9]/95 text-espresso shadow-[0_3px_0_#1e1a18] transition-colors hover:text-cola-red sm:hidden"
            >
              <ChevronRight size={21} />
            </button>
          </>
        )}

        {visibleSlides.length > 1 && (
          <div className="absolute -bottom-1 left-1/2 z-20 flex -translate-x-1/2 gap-2" aria-label="Homepage slides">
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
        )}
      </div>
    </motion.div>
  );
}

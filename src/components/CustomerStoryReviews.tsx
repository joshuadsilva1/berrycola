import { useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function CustomerStoryReviews({ images }: { images: string[] }) {
  const trackRef = useRef<HTMLDivElement>(null);

  if (!images.length) return null;

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.querySelector<HTMLElement>("[data-story-card]");
    const step = firstCard ? firstCard.offsetWidth + 20 : track.clientWidth * 0.75;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section className="py-12 sm:py-16" aria-labelledby="customer-reviews-heading">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-6 flex items-center justify-between gap-4 sm:mb-8">
          <h2 id="customer-reviews-heading" className="font-display text-2xl text-espresso sm:text-3xl">
            Customer Reviews
          </h2>
          {images.length > 1 && (
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Scroll customer reviews left"
                onClick={() => scroll(-1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-espresso/20 bg-white text-espresso transition-colors hover:border-espresso/50"
              >
                <ChevronLeft size={19} />
              </button>
              <button
                type="button"
                aria-label="Scroll customer reviews right"
                onClick={() => scroll(1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-espresso/20 bg-white text-espresso transition-colors hover:border-espresso/50"
              >
                <ChevronRight size={19} />
              </button>
            </div>
          )}
        </div>

        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, index) => (
            <motion.div
              key={`${image}-${index}`}
              data-story-card
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, delay: Math.min(index % 5, 4) * 0.05 }}
              className="w-[76vw] max-w-[280px] shrink-0 snap-start"
            >
              <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-[#f7f4ef]">
                <img
                  src={image}
                  alt={`Customer review ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

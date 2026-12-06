import { useEffect, useRef, useState, type CSSProperties } from "react";

interface AnnouncementBannerProps {
  visible: boolean;
  messages: string[];
}

export default function AnnouncementBanner({ visible, messages }: AnnouncementBannerProps) {
  const content = messages.map((message) => message.trim()).filter(Boolean);
  const contentKey = content.join("\n");
  const groupRef = useRef<HTMLSpanElement | null>(null);
  const [copyCount, setCopyCount] = useState(2);
  const [loopWidth, setLoopWidth] = useState(0);

  useEffect(() => {
    const measure = () => {
      const width = groupRef.current?.getBoundingClientRect().width ?? 0;
      if (!width) return;
      setLoopWidth(width);
      setCopyCount(Math.max(2, Math.ceil(window.innerWidth / width) + 1));
    };

    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (groupRef.current) observer?.observe(groupRef.current);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [contentKey, visible]);

  if (!visible || content.length === 0) return null;

  return (
    <div
      className="announcement-banner fixed inset-x-0 top-0 z-40 h-8 overflow-hidden bg-cola-red text-white"
      role="region"
      aria-label="Store announcement"
    >
      <div
        className="announcement-track flex h-full w-max items-center whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] sm:text-[11px]"
        style={{ "--announcement-loop-width": `${loopWidth}px` } as CSSProperties}
      >
        {Array.from({ length: copyCount }, (_, copy) => (
          <span key={copy} ref={copy === 0 ? groupRef : undefined} aria-hidden={copy > 0} className="inline-flex shrink-0 items-center">
            {content.map((message, index) => (
              <span key={`${copy}-${index}`} className="inline-flex items-center">
                <span className="px-8">{message}</span>
                {index < content.length - 1 && <span aria-hidden="true" className="text-white/70">✦</span>}
              </span>
            ))}
            <span aria-hidden="true" className="px-8 text-white/70">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

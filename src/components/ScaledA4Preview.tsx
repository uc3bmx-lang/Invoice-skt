import React, { useEffect, useRef, useState } from 'react';
import { A4DocumentBundle, chunkItems, ITEMS_PER_PAGE, type BundleEntry } from './A4DocumentBundle';

interface ScaledA4PreviewProps {
  entries: BundleEntry[];
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

export const ScaledA4Preview: React.FC<ScaledA4PreviewProps> = ({ entries }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const available = el.clientWidth;
      if (available <= 0) return;
      const nextScale = Math.min(1, available / A4_WIDTH_PX);
      setScale(nextScale);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const totalPages = entries.reduce(
    (sum, entry) => sum + chunkItems(entry.doc.items, ITEMS_PER_PAGE).length,
    0
  );
  const safeTotalPages = Math.max(1, totalPages);
  const pageGap = 24;
  const unscaledHeight = safeTotalPages * A4_HEIGHT_PX + (safeTotalPages - 1) * pageGap;

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <div
        className="mx-auto relative"
        style={{
          width: `${Math.round(A4_WIDTH_PX * scale)}px`,
          height: `${Math.round(unscaledHeight * scale)}px`,
        }}
      >
        <div
          style={{
            width: `${A4_WIDTH_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            display: 'flex',
            flexDirection: 'column',
            gap: `${pageGap}px`,
          }}
          className="[&_.a4-page-slot]:shadow-[0_2px_16px_rgba(15,23,42,0.08)] [&_.a4-page-slot]:ring-1 [&_.a4-page-slot]:ring-[#CBD5E1]"
        >
          <A4DocumentBundle entries={entries} />
        </div>
      </div>
    </div>
  );
};

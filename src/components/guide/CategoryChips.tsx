"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type CategoryChip = {
  id: string;
  label: string;
  count: number;
};

type CategoryChipsProps = {
  selected: string;
  onChange: (value: string) => void;
};

const CATEGORIES: CategoryChip[] = [
  { id: "All", label: "All", count: 12 },
  { id: "Monument", label: "Monument", count: 3 },
  { id: "Fort", label: "Fort", count: 2 },
  { id: "Historical Site", label: "Historical Site", count: 2 },
  { id: "Palace/Museum", label: "Palace/Museum", count: 2 },
  { id: "Mosque", label: "Mosque", count: 1 },
  { id: "Temple", label: "Temple", count: 1 },
  { id: "Museum", label: "Museum", count: 1 },
  { id: "Lake Landmark", label: "Lake Landmark", count: 1 },
  { id: "Studio/Theme Park", label: "Studio/Theme Park", count: 1 },
  { id: "Zoo/Safari Park", label: "Zoo/Safari Park", count: 1 },
  { id: "Heritage Hotel/Palace", label: "Heritage Hotel/Palace", count: 1 },
  { id: "Crafts Village", label: "Crafts Village", count: 1 },
];

export function CategoryChips({ selected, onChange }: CategoryChipsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollPosition, setScrollPosition] = useState({ left: 0, max: 0 });

  const scrollLeft = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollBy({ left: -160, behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollBy({ left: 160, behavior: "smooth" });
  }, []);

  const handleScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    setScrollPosition({ left: node.scrollLeft, max: node.scrollWidth - node.clientWidth });
  }, []);

  return (
    <div className="category-chips-container" onScroll={handleScroll}>
      <div className="chip-scroll-edge chip-scroll-edge--start" aria-hidden="true" />
      <div
        ref={scrollRef}
        className="chip-scroll"
        role="group"
        aria-label="Filter places by category"
      >
        <Button
          variant={selected === "All" ? "default" : "outline"}
          className="chip"
          aria-pressed={selected === "All"}
          onClick={() => onChange("All")}
        >
          All <span className="chip-count">{CATEGORIES[0].count}</span>
        </Button>
        {CATEGORIES.slice(1).map((chip) => (
          <Button
            key={chip.id}
            variant={selected === chip.id ? "default" : "outline"}
            className="chip"
            aria-pressed={selected === chip.id}
            onClick={() => onChange(chip.id)}
          >
            {chip.label} <span className="chip-count">{chip.count}</span>
          </Button>
        ))}
      </div>
      <div className="chip-scroll-edge chip-scroll-edge--end" aria-hidden="true" />
      <button
        className="chip-scroll-button chip-scroll-button--prev"
        onClick={scrollLeft}
        disabled={scrollPosition.left <= 0}
        aria-label="Scroll categories left"
      >
        <span aria-hidden="true">‹</span>
        <span className="sr-only">Scroll categories left</span>
      </button>
      <button
        className="chip-scroll-button chip-scroll-button--next"
        onClick={scrollRight}
        disabled={scrollPosition.left >= scrollPosition.max - 1}
        aria-label="Scroll categories right"
      >
        <span aria-hidden="true">›</span>
        <span className="sr-only">Scroll categories right</span>
      </button>
    </div>
  );
}

"use client";
import { useState } from "react";
export function PriceFilter({
  initial,
  max,
}: {
  initial: number;
  max: number;
}) {
  const [value, setValue] = useState(Math.min(initial, max));
  return (
    <label>
      Maximum price · ₹{value.toLocaleString("en-IN")}
      <input
        aria-label="Maximum price"
        type="range"
        name="price"
        min="0"
        max={max}
        step="100"
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </label>
  );
}

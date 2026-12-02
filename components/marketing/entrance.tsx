"use client";
import { motion, useReducedMotion } from "framer-motion";
export function Entrance({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={false}
      whileHover={reduced ? undefined : { y: -2 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

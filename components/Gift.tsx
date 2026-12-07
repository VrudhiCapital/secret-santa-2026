"use client";

import { motion, useReducedMotion } from "framer-motion";

export default function Gift() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden
      className="mx-auto w-36"
      animate={reduce ? undefined : { rotate: [0, -7, 7, -7, 7, -3, 0], y: [0, -8, 0, -8, 0, -4, 0] }}
      transition={{ duration: 1.5, ease: "easeInOut" }}
    >
      <svg viewBox="0 0 120 120" className="w-full">
        <rect x="20" y="56" width="80" height="54" rx="6" fill="#b3202f" />
        <rect x="14" y="40" width="92" height="22" rx="5" fill="#8d1623" />
        <rect x="53" y="40" width="14" height="70" fill="#e0b84f" />
        <path d="M60 40 C 40 12, 20 26, 38 38 C 46 43, 54 41, 60 40Z" fill="#e0b84f" />
        <path d="M60 40 C 80 12, 100 26, 82 38 C 74 43, 66 41, 60 40Z" fill="#c99a2e" />
        <circle cx="60" cy="40" r="6" fill="#e0b84f" />
      </svg>
    </motion.div>
  );
}

"use client";

import { motion, useReducedMotion } from "framer-motion";

/** A gift tag hanging from a string. It swings once when the page loads. */
export default function Tag({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="relative mx-auto mt-6 w-full max-w-md pt-28"
      style={{ transformOrigin: "50% 0" }}
      animate={reduce ? undefined : { rotate: [0, 3.5, -2.5, 1.5, -0.6, 0] }}
      transition={{ duration: 2.4, ease: "easeInOut", delay: 0.25 }}
    >
      <svg aria-hidden className="absolute left-1/2 top-0 h-[140px] w-24 -translate-x-1/2" viewBox="0 0 96 140" fill="none">
        <path d="M48 0 C 14 40, 82 84, 48 138" stroke="#e0b84f" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="tag-wrap">
        <div className="tag px-7 pb-9 pt-16 sm:px-10">{children}</div>
      </div>
      <span className="tag-ring" style={{ top: "calc(7rem + 26px)" }} aria-hidden />
    </motion.div>
  );
}

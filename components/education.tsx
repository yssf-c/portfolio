"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Diplomas } from "@/components/diplomas";

const EASE = [0.55, 0.45, 0.16, 1] as const;

export function Education() {
  const titleRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section id="education" className="relative overflow-hidden py-32">
      {/* Static noise with fade */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "url(/textures/grain.webp)",
          backgroundSize: "96px",
          maskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          WebkitMaskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          opacity: 0.06,
        }}
      />

      <div className="container mx-auto px-6 md:px-12">
        {/* Section Title */}
        <div ref={titleRef} className="relative mb-16 md:mb-24">
          <div className="flex items-center">
            <motion.span
              initial={{ opacity: 0, x: -50 }}
              animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -50 }}
              transition={{ duration: 1, ease: EASE }}
              className="text-section font-light text-foreground"
            >
              ED
            </motion.span>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={isInView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
              className="mx-2 flex flex-col items-center md:mx-4"
            >
              <span className="arabic-bracket text-lg md:text-xl">「</span>
              <span className="font-arabic text-xl text-[hsl(var(--gold))] md:text-3xl">
                تعليم
              </span>
              <span className="arabic-bracket text-lg md:text-xl">」</span>
            </motion.div>

            <motion.span
              initial={{ opacity: 0, x: 50 }}
              animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 50 }}
              transition={{ duration: 1, ease: EASE }}
              className="text-section font-light text-foreground"
            >
              U
            </motion.span>
          </div>
        </div>

        <Diplomas />
      </div>
    </section>
  );
}

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * PageTransition:
 * Silky optical cross-fade & subtle 6px lift with cubic-bezier(0.22, 1, 0.36, 1).
 * Respects system prefers-reduced-motion settings.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({ children, className = '' }) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.995 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.998 }}
      transition={{
        duration: 0.18,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`w-full ${className}`}
    >
      {children}
    </motion.div>
  );
};

/*
 * Avoid transition `delay` on elements that can unmount quickly: framer-motion 11 throws
 * (mixObject, null) when a delayed animation's element is gone before its first frame, and
 * every later animation then throws too.
 */

/**
 * Staggered Grid Container & Item helpers
 * 40ms stagger per item, capped at 6 items for silky flowing grids.
 */
export const staggerGridContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const staggerGridItem = {
  hidden: { opacity: 0, y: 12, scale: 0.98 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: Math.min(i, 6) * 0.04,
      duration: 0.32,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default PageTransition;

import React from 'react';
import { motion } from 'framer-motion';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

interface PageWrapperProps {
  children: React.ReactNode;
  noFooter?: boolean;
  noPadding?: boolean;
}

/** Wraps every page with the Navbar, smooth transition animation, and optional Footer. */
export function PageWrapper({ children, noFooter = false, noPadding = false }: PageWrapperProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        className={`flex-1 ${noPadding ? '' : 'pt-16'}`}
      >
        {children}
      </motion.main>
      {!noFooter && <Footer />}
    </div>
  );
}

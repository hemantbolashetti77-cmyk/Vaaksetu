import React from 'react';
import { motion } from 'framer-motion';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  onClick?: () => void;
}

export function Card({ children, className = '', hoverable = false, onClick }: CardProps) {
  return (
    <motion.div
      whileHover={hoverable ? { y: -3, boxShadow: '0 8px 30px rgba(216,90,48,0.10)' } : {}}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={`
        bg-white rounded-2xl border border-[#D3D1C7] p-6 shadow-sm
        ${hoverable ? 'cursor-pointer' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
}

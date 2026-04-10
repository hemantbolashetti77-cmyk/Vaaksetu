import React from 'react';

type BadgeVariant = 'coral' | 'amber' | 'gray' | 'pink';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  coral: 'bg-[#FFF5EE] text-[#D85A30] border border-[#F5C4B3]',
  amber: 'bg-[#FAEEDA] text-[#BA7517] border border-[#FAC775]',
  gray: 'bg-[#F1EFE8] text-[#5F5E5A] border border-[#D3D1C7]',
  pink: 'bg-[#FBEAF0] text-[#D4537E] border border-[#D4537E]/30',
};

export function Badge({ variant = 'gray', children, className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  );
}

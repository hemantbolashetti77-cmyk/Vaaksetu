import React from 'react';

type SkeletonVariant = 'text-line' | 'card' | 'avatar' | 'bubble';

interface SkeletonLoaderProps {
  variant?: SkeletonVariant;
  count?: number;
  className?: string;
}

function SkeletonBase({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`animate-shimmer rounded-lg ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

/** Shimmering placeholder UI displayed while content is loading. */
export function SkeletonLoader({ variant = 'text-line', count = 1, className = '' }: SkeletonLoaderProps) {
  const items = Array.from({ length: count });

  if (variant === 'text-line') {
    return (
      <div className={`space-y-2 ${className}`}>
        {items.map((_, i) => (
          <SkeletonBase key={i} className="h-4 w-full" style={{ width: `${70 + (i % 3) * 10}%` } as React.CSSProperties} />
        ))}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className={`space-y-4 ${className}`}>
        {items.map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-[#D3D1C7] p-6 space-y-3">
            <SkeletonBase className="h-5 w-1/2" />
            <SkeletonBase className="h-4 w-full" />
            <SkeletonBase className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'avatar') {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <SkeletonBase className="h-10 w-10 rounded-full flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonBase className="h-4 w-1/3" />
          <SkeletonBase className="h-3 w-1/2" />
        </div>
      </div>
    );
  }

  if (variant === 'bubble') {
    return (
      <div className={`space-y-4 ${className}`}>
        {items.map((_, i) => (
          <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
            <SkeletonBase className={`h-12 rounded-2xl ${i % 2 === 0 ? 'w-48' : 'w-64'}`} />
          </div>
        ))}
      </div>
    );
  }

  return null;
}

import React from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff } from 'lucide-react';
import { Spinner } from './spinner';

type MicState = 'idle' | 'recording' | 'processing';

interface MicButtonProps {
  state: MicState;
  onClick: () => void;
  className?: string;
}

/** Large animated microphone button with idle, pulsing recording, and processing states. */
export function MicButton({ state, onClick, className = '' }: MicButtonProps) {
  const ariaLabel =
    state === 'idle'
      ? 'Start recording'
      : state === 'recording'
      ? 'Stop recording'
      : 'Processing audio';

  const bgColor =
    state === 'processing' ? '#BA7517' : '#D85A30';

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {state === 'recording' && (
        <span
          className="absolute inset-0 rounded-full bg-[#D85A30] opacity-30 animate-ping-slow"
          aria-hidden="true"
        />
      )}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onClick}
        aria-label={ariaLabel}
        aria-pressed={state === 'recording'}
        className="relative w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D85A30] focus-visible:ring-offset-2 transition-colors duration-200"
        style={{ backgroundColor: bgColor }}
      >
        {state === 'processing' ? (
          <Spinner size="md" color="white" />
        ) : state === 'recording' ? (
          <MicOff size={28} strokeWidth={2} />
        ) : (
          <Mic size={28} strokeWidth={2} />
        )}
      </motion.button>
    </div>
  );
}

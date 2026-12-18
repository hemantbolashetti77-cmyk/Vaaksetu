import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';
import { Toast } from '@/hooks/useToast';

interface ToastNotificationProps {
  toasts: Toast[];
  removeToast: (id: string) => void;
}

const icons = {
  success: <CheckCircle size={18} className="text-[#D85A30]" />,
  error: <XCircle size={18} className="text-[#993C1D]" />,
  info: <Info size={18} className="text-[#BA7517]" />,
};

/** Floating bottom-right toast stack for success, info, and error alerts. */
export function ToastNotification({ toasts, removeToast }: ToastNotificationProps) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map(toast => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            className="flex items-center gap-3 bg-white border border-[#D3D1C7] rounded-xl px-4 py-3 shadow-lg max-w-sm"
          >
            {icons[toast.type]}
            <span className="text-sm text-[#2C2C2A] flex-1">{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#888780] hover:text-[#2C2C2A] transition-colors"
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

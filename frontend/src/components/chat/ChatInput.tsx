import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Mic, MicOff } from 'lucide-react';

interface ChatInputProps {
  onSend: (message: string) => void;
  onVoiceToggle?: () => void;
  isListening?: boolean;
  voiceText?: string;
  disabled?: boolean;
  placeholder?: string;
}

/** Bottom message bar supporting auto-growing text input, Enter-to-send, and mic voice dictation. */
export function ChatInput({
  onSend,
  onVoiceToggle,
  isListening = false,
  voiceText,
  disabled,
  placeholder = 'Describe symptoms or tap the mic to speak...',
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof voiceText === 'string' && voiceText.length > 0) {
      setValue(voiceText);
    }
  }, [voiceText]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 96) + 'px';
    }
  }, [value]);

  const handleSend = () => {
    if (!value.trim() || disabled || isListening) return;
    onSend(value.trim());
    setValue('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-t border-[#D3D1C7] bg-white px-4 py-3"
    >
      <div className="flex items-end gap-2 max-w-4xl mx-auto">
        {onVoiceToggle && (
          <button
            type="button"
            onClick={onVoiceToggle}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            title={isListening ? 'Stop listening' : 'Speak into microphone'}
            className={`mb-1 w-9 h-9 rounded-xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] ${
              isListening
                ? 'bg-[#D85A30] text-white animate-pulse'
                : 'text-[#5F5E5A] hover:text-[#D85A30] hover:bg-[#FFF5EE]'
            }`}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={isListening ? 'Listening... speak now, then tap mic to stop' : placeholder}
            rows={1}
            className="w-full resize-none rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-2.5 text-sm text-[#2C2C2A] placeholder:text-[#888780] focus:outline-none focus:border-[#D85A30] focus:ring-2 focus:ring-[#D85A30]/20 transition-all disabled:opacity-50"
            style={{ maxHeight: 96, minHeight: 44 }}
          />
          {value.length > 200 && (
            <span className="absolute right-2 bottom-1.5 text-xs text-[#888780]">
              {value.length}
            </span>
          )}
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleSend}
          disabled={!value.trim() || disabled || isListening}
          aria-label="Send message"
          className="mb-1 w-9 h-9 rounded-xl bg-[#D85A30] text-white flex items-center justify-center hover:bg-[#993C1D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] focus-visible:ring-offset-1"
        >
          <Send size={16} />
        </motion.button>
      </div>
    </motion.div>
  );
}

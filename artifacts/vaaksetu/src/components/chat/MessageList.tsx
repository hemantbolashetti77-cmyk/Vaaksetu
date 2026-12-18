import React, { useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Message } from '@/hooks/useChat';
import { ChatBubble } from './ChatBubble';
import { TypingIndicator } from './TypingIndicator';

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  language?: string;
}

/** Scrollable list of chat messages that auto-scrolls to the latest reply. */
export function MessageList({ messages, isLoading, language = 'en-IN' }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6">
      {messages.length === 0 && (
        <div className="flex flex-col items-center justify-center h-full text-center py-12">
          <div className="w-16 h-16 rounded-full bg-[#FFF5EE] flex items-center justify-center mb-4">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M16 4C9.373 4 4 9.373 4 16s5.373 12 12 12 12-5.373 12-12S22.627 4 16 4z" stroke="#D85A30" strokeWidth="2" fill="none"/>
              <path d="M12 13h8M12 17h6" stroke="#D85A30" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <h3 className="text-[#2C2C2A] font-semibold mb-1">Start a conversation</h3>
          <p className="text-sm text-[#5F5E5A] max-w-xs">
            Describe symptoms or tap the mic to speak in Hindi, English, or regional languages.
          </p>
        </div>
      )}
      {messages.map((msg, i) => (
        <ChatBubble key={msg.id} message={msg} index={i} language={language} />
      ))}
      <AnimatePresence>
        {isLoading && <TypingIndicator />}
      </AnimatePresence>
      <div ref={bottomRef} />
    </div>
  );
}

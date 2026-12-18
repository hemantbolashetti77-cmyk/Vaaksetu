import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, Square } from 'lucide-react';
import type { Message } from '@/hooks/useChat';
import { speakText, stopSpeaking } from '@/utils/speech';

interface ChatBubbleProps {
  message: Message;
  index: number;
  language?: string;
}

/** Converts basic markdown (**bold**, - bullets, > quotes) into styled HTML inside chat replies. */
function renderMarkdown(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    if (line.startsWith('- ')) {
      return <li key={i} className="ml-4 list-disc">{line.slice(2)}</li>;
    }
    if (line.startsWith('> ')) {
      return (
        <blockquote key={i} className="border-l-4 border-[#D85A30] pl-3 italic text-[#5F5E5A] my-1">
          {line.slice(2)}
        </blockquote>
      );
    }
    const boldProcessed = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    return (
      <p
        key={i}
        className="mb-1 last:mb-0"
        dangerouslySetInnerHTML={{ __html: boldProcessed }}
      />
    );
  });
}

/** Renders a single user or AI chat bubble, with a "Listen" button on AI replies. */
export function ChatBubble({ message, index, language = 'en-IN' }: ChatBubbleProps) {
  const isUser = message.role === 'user';
  const [speaking, setSpeaking] = useState(false);

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakText(message.content, language, () => setSpeaking(false));
    if (ok) setSpeaking(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.25 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
    >
      <div
        className={`max-w-[78%] px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[#FFF5EE] border-l-4 border-[#D85A30] rounded-2xl rounded-tl-sm text-[#2C2C2A] ml-auto'
            : 'bg-white border border-[#D3D1C7] rounded-2xl rounded-bl-sm text-[#2C2C2A] mr-auto'
        }`}
      >
        {isUser ? (
          <p>{message.content}</p>
        ) : (
          <div className="prose-sm">{renderMarkdown(message.content)}</div>
        )}
        <div className="flex items-center justify-between gap-3 mt-1.5">
          <p className="text-xs text-[#888780]">
            {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </p>
          {!isUser && (
            <button
              type="button"
              onClick={handleToggleSpeak}
              className="inline-flex items-center gap-1 text-xs text-[#5F5E5A] hover:text-[#D85A30] transition-colors"
              aria-label={speaking ? 'Stop reading' : 'Read reply aloud'}
            >
              {speaking ? <Square size={11} /> : <Volume2 size={12} />}
              {speaking ? 'Stop' : 'Listen'}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

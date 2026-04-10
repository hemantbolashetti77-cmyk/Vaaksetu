import React from 'react';
import { motion } from 'framer-motion';
import { Message } from '@/hooks/useChat';

interface ChatBubbleProps {
  message: Message;
  index: number;
}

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

export function ChatBubble({ message, index }: ChatBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
    >
      <div
        className={`max-w-[75%] px-4 py-3 text-sm leading-relaxed ${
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
        <p className="text-xs text-[#888780] mt-1.5">
          {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </motion.div>
  );
}

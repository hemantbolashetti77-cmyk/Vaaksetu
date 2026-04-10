import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, ChevronRight, Clock } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { MessageList } from '@/components/chat/MessageList';
import { ChatInput } from '@/components/chat/ChatInput';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useChat } from '@/hooks/useChat';

const conversationStarters = [
  'I have a persistent headache for two days...',
  'Feeling fatigued and dizzy in the mornings...',
  'Sharp chest pain after eating...',
  'Swollen ankle after a walk...',
];

export function Chat() {
  const { messages, isLoading, error, sendMessage, clearMessages } = useChat();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions] = useState([
    { id: '1', date: 'Apr 8, 2026', preview: 'Headache on left side...' },
    { id: '2', date: 'Apr 5, 2026', preview: 'Burning sensation after...' },
    { id: '3', date: 'Apr 1, 2026', preview: 'Swollen knee after...' },
  ]);

  return (
    <PageWrapper noFooter>
      <div className="flex h-[calc(100vh-64px)] overflow-hidden">
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ x: -280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -280, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-y-0 left-0 z-30 w-72 bg-white border-r border-[#D3D1C7] shadow-lg md:hidden pt-16"
            >
              <div className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-[#2C2C2A]">Conversations</h2>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close sidebar"
                    className="text-[#5F5E5A] hover:text-[#2C2C2A]"
                  >
                    <X size={18} />
                  </button>
                </div>
                <SidebarContent sessions={sessions} onNewChat={clearMessages} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="hidden md:flex flex-col w-64 bg-white border-r border-[#D3D1C7] flex-shrink-0 pt-4">
          <div className="px-4 mb-4">
            <h2 className="font-semibold text-[#2C2C2A] mb-3">Conversations</h2>
            <Button variant="secondary" size="sm" className="w-full justify-center" onClick={clearMessages}>
              <Plus size={14} />
              New Chat
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 space-y-1">
            <SidebarContent sessions={sessions} onNewChat={clearMessages} />
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden bg-[#F1EFE8]">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-[#D3D1C7] bg-white">
            <button
              className="md:hidden text-[#5F5E5A] hover:text-[#2C2C2A]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
            >
              <ChevronRight size={20} />
            </button>
            <h1 className="font-semibold text-[#2C2C2A]">Chat with Vaaksetu</h1>
            <Badge variant="coral" className="ml-auto">AI</Badge>
          </div>

          {messages.length === 0 && !isLoading && (
            <div className="p-6">
              <p className="text-xs text-[#888780] mb-3 uppercase tracking-wide font-medium">Try asking about</p>
              <div className="flex flex-wrap gap-2">
                {conversationStarters.map(s => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-sm bg-white border border-[#D3D1C7] rounded-xl px-3 py-2 text-[#5F5E5A] hover:border-[#D85A30] hover:text-[#D85A30] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mx-4 mt-3 border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-3 text-sm text-[#993C1D]">
              {error}
            </div>
          )}

          <MessageList messages={messages} isLoading={isLoading} />
          <ChatInput onSend={sendMessage} disabled={isLoading} />
        </div>
      </div>
    </PageWrapper>
  );
}

function SidebarContent({
  sessions,
  onNewChat,
}: {
  sessions: { id: string; date: string; preview: string }[];
  onNewChat: () => void;
}) {
  return (
    <>
      {sessions.map(s => (
        <button
          key={s.id}
          className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-[#F1EFE8] transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30]"
        >
          <div className="flex items-center gap-1.5 text-xs text-[#888780] mb-0.5">
            <Clock size={11} />
            {s.date}
          </div>
          <p className="text-sm text-[#2C2C2A] truncate">{s.preview}</p>
        </button>
      ))}
    </>
  );
}

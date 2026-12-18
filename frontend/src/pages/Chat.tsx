import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, ChevronRight, Clock, Trash2, Languages, BookmarkPlus, Check } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { MessageList } from '@/components/chat/MessageList';
import { ChatInput } from '@/components/chat/ChatInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useChat, type ChatThread } from '@/hooks/useChat';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { useAuth } from '@/context/AuthContext';
import { useSession } from '@/context/SessionContext';
import { SUPPORTED_LANGUAGES } from '@/utils/speech';
import { analyzeSymptoms } from '@/utils/symptomAnalyzer';

// Quick-start example symptoms shown on an empty chat screen
const conversationStarters = [
  'I have a persistent headache for two days...',
  'High fever with chills since last night...',
  'मुझे दो दिन से बुखार और खांसी है',
  'Chest pain and difficulty breathing',
];

/**
 * Text + Voice Chat page (/chat):
 * Lets users chat in multiple languages, save threads in MongoDB (/api/chats),
 * and optionally save the conversation as a formal Patient Record (/api/sessions).
 */
export function Chat() {
  const { admin } = useAuth();
  const { addSession } = useSession();
  const [language, setLanguage] = useState(admin?.preferredLanguage || 'en-IN');
  const {
    threads,
    activeThreadId,
    messages,
    isLoading,
    error,
    sendMessage,
    selectThread,
    deleteThread,
    clearMessages,
  } = useChat(language);

  const {
    isRecording,
    liveText,
    error: voiceError,
    startRecording,
    stopRecording,
    resetTranscript,
  } = useAudioRecorder(language);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [savedToRecords, setSavedToRecords] = useState(false);

  const handleVoiceToggle = async () => {
    if (!isRecording) {
      resetTranscript();
      await startRecording(language);
    } else {
      await stopRecording();
    }
  };

  const handleSaveRecord = () => {
    const userMsgs = messages.filter((m) => m.role === 'user').map((m) => m.content).join(' | ');
    const aiMsgs = messages.filter((m) => m.role === 'assistant');
    const latestAi = aiMsgs[aiMsgs.length - 1]?.content ?? '';
    if (!userMsgs) return;

    const triage = analyzeSymptoms(userMsgs, language);
    addSession({
      id: Date.now().toString(),
      date: new Date().toISOString(),
      duration: 60,
      transcript: userMsgs,
      response: latestAi || triage.response,
      symptoms: triage.symptoms,
      patientName: patientName.trim() || 'Chat Patient',
      village: admin?.location,
      urgency: triage.urgency,
      language,
      source: 'chat',
      adminId: admin?.adminId,
      adminName: admin?.fullName,
    });
    setSavedToRecords(true);
    setTimeout(() => setSavedToRecords(false), 3000);
  };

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
                <SidebarContent
                  threads={threads}
                  activeThreadId={activeThreadId}
                  onSelect={(id) => {
                    selectThread(id);
                    setSidebarOpen(false);
                  }}
                  onDelete={deleteThread}
                  onNewChat={clearMessages}
                />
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
            <SidebarContent
              threads={threads}
              activeThreadId={activeThreadId}
              onSelect={selectThread}
              onDelete={deleteThread}
              onNewChat={clearMessages}
            />
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden bg-[#F1EFE8]">
          <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 border-b border-[#D3D1C7] bg-white">
            <button
              className="md:hidden text-[#5F5E5A] hover:text-[#2C2C2A]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
            >
              <ChevronRight size={20} />
            </button>
            <h1 className="font-semibold text-[#2C2C2A]">Chat with Vaaksetu</h1>
            <Badge variant="coral">AI Triage</Badge>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Patient name (optional)"
                className="hidden sm:block w-40 rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1 text-xs text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
              />
              <div className="flex items-center gap-1 rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2 py-1">
                <Languages size={14} className="text-[#D85A30]" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="text-xs font-medium text-[#2C2C2A] bg-transparent focus:outline-none"
                  aria-label="Select language"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.shortLabel}</option>
                  ))}
                </select>
              </div>
              {messages.length > 0 && (
                <Button variant="secondary" size="sm" onClick={handleSaveRecord}>
                  {savedToRecords ? <Check size={14} /> : <BookmarkPlus size={14} />}
                  {savedToRecords ? 'Saved' : 'Save Record'}
                </Button>
              )}
            </div>
          </div>

          {messages.length === 0 && !isLoading && (
            <div className="p-6">
              <p className="text-xs text-[#888780] mb-3 uppercase tracking-wide font-medium">
                Try asking or tap the mic to speak
              </p>
              <div className="flex flex-wrap gap-2">
                {conversationStarters.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s, language)}
                    className="text-sm bg-white border border-[#D3D1C7] rounded-xl px-3 py-2 text-[#5F5E5A] hover:border-[#D85A30] hover:text-[#D85A30] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(error || voiceError) && (
            <div className="mx-4 mt-3 border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-3 text-sm text-[#993C1D]">
              {error || voiceError}
            </div>
          )}

          <MessageList messages={messages} isLoading={isLoading} language={language} />
          <ChatInput
            onSend={(msg) => sendMessage(msg, language)}
            onVoiceToggle={handleVoiceToggle}
            isListening={isRecording}
            voiceText={liveText}
            disabled={isLoading}
          />
        </div>
      </div>
    </PageWrapper>
  );
}

function SidebarContent({
  threads,
  activeThreadId,
  onSelect,
  onDelete,
}: {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNewChat: () => void;
}) {
  if (threads.length === 0) {
    return (
      <p className="text-xs text-[#888780] px-3 py-4">
        No saved chats yet. Start a conversation or speak using the mic.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {threads.map((s) => (
        <div
          key={s.id}
          className={`group flex items-center gap-1 rounded-xl px-3 py-2.5 transition-colors ${
            activeThreadId === s.id ? 'bg-[#FFF5EE] border border-[#F5C4B3]' : 'hover:bg-[#F1EFE8]'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelect(s.id)}
            className="flex-1 text-left min-w-0"
          >
            <div className="flex items-center gap-1.5 text-xs text-[#888780] mb-0.5">
              <Clock size={11} />
              <span>{new Date(s.updatedAt).toLocaleDateString()}</span>
            </div>
            <p className="text-sm text-[#2C2C2A] truncate font-medium">{s.title}</p>
          </button>
          <button
            type="button"
            onClick={() => onDelete(s.id)}
            aria-label="Delete conversation"
            className="opacity-60 group-hover:opacity-100 p-1 rounded-lg text-[#888780] hover:text-[#993C1D] hover:bg-[#FAECE7] transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

import React from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Home } from '@/pages/Home';
import { VoiceSession } from '@/pages/VoiceSession';
import { Chat } from '@/pages/Chat';
import { History } from '@/pages/History';
import { SessionDetail } from '@/pages/SessionDetail';
import { NotFound } from '@/pages/NotFound';
import { SessionProvider } from '@/context/SessionContext';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route path="/voice" element={<VoiceSession />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<SessionDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, '') || '';
  return (
    <SessionProvider>
      <BrowserRouter basename={base}>
        <AnimatedRoutes />
      </BrowserRouter>
    </SessionProvider>
  );
}

export default App;

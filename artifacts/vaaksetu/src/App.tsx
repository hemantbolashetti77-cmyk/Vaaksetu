import React from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Home } from '@/pages/Home';
import { VoiceSession } from '@/pages/VoiceSession';
import { Chat } from '@/pages/Chat';
import { History } from '@/pages/History';
import { SessionDetail } from '@/pages/SessionDetail';
import { Login } from '@/pages/Login';
import { NotFound } from '@/pages/NotFound';
import { SessionProvider } from '@/context/SessionContext';
import { AuthProvider } from '@/context/AuthContext';

/** Handles page switching with smooth fade animations between routes. */
function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />                     {/* Landing / Dashboard */}
        <Route path="/voice" element={<VoiceSession />} />        {/* Live voice triage */}
        <Route path="/chat" element={<Chat />} />                 {/* Text + mic chat triage */}
        <Route path="/history" element={<History />} />           {/* Saved patient records */}
        <Route path="/history/:id" element={<SessionDetail />} /> {/* Single record details */}
        <Route path="/login" element={<Login />} />               {/* Admin sign-in & profile */}
        <Route path="*" element={<NotFound />} />                 {/* Fallback 404 page */}
      </Routes>
    </AnimatePresence>
  );
}

/** Root application component wrapping auth state, patient session storage, and routing. */
function App() {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, '') || '';
  return (
    <AuthProvider>
      <SessionProvider>
        <BrowserRouter basename={base}>
          <AnimatedRoutes />
        </BrowserRouter>
      </SessionProvider>
    </AuthProvider>
  );
}

export default App;

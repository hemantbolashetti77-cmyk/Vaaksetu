import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Calendar, Clock, AlertCircle, Trash2, Volume2, Square, User, MapPin, UserCheck } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AudioWaveform } from '@/components/ui/AudioWaveform';
import { useSession } from '@/context/SessionContext';
import { formatDate, formatTime, formatDuration } from '@/utils/formatters';
import { speakText, stopSpeaking } from '@/utils/speech';

/**
 * Single Patient Record page (/history/:id):
 * Shows full patient metadata, audio waveform player, symptom transcript,
 * AI triage guidance (with TTS Listen button), and .txt report download.
 */
export function SessionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { sessions, deleteSession } = useSession();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const session = sessions.find((s) => s.id === id);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  if (!session) {
    return (
      <PageWrapper>
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <AlertCircle size={40} className="text-[#D85A30] mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-[#2C2C2A] mb-2">Patient record not found</h1>
          <p className="text-sm text-[#5F5E5A] mb-6">This record may have been deleted or does not exist.</p>
          <Link to="/history">
            <Button variant="primary">Back to Patient Records</Button>
          </Link>
        </div>
      </PageWrapper>
    );
  }

  const handleDelete = () => {
    stopSpeaking();
    deleteSession(session.id);
    navigate('/history');
  };

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const ok = speakText(session.response, session.language || 'en-IN', () => setIsSpeaking(false));
    if (ok) setIsSpeaking(true);
  };

  const handleExport = () => {
    const content = `Vaaksetu Patient Report\n${'='.repeat(40)}\nPatient: ${session.patientName || 'Walk-in Patient'}${session.patientAge ? ` (${session.patientAge} yrs)` : ''}\nLocation: ${session.village || 'N/A'}\nAdmin: ${session.adminName || 'Guest'}\nDate: ${formatDate(session.date)} at ${formatTime(session.date)}\nDuration: ${formatDuration(session.duration)}\nUrgency: ${(session.urgency || 'low').toUpperCase()}\n\nSymptoms Transcript:\n${'─'.repeat(30)}\n${session.transcript}\n\nAI Guidance:\n${'─'.repeat(30)}\n${session.response.replace(/\*\*(.*?)\*\*/g, '$1').replace(/^- /gm, '• ')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-record-${session.id}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const urgencyVariant =
    session.urgency === 'emergency' || session.urgency === 'high'
      ? 'coral'
      : session.urgency === 'moderate'
        ? 'amber'
        : 'gray';

  const renderResponse = (text: string) =>
    text.split('\n').map((line, i) => {
      if (!line.trim()) return <br key={i} />;
      if (line.startsWith('- ')) return <li key={i} className="ml-5 list-disc text-[#2C2C2A]">{line.slice(2)}</li>;
      if (line.startsWith('> '))
        return (
          <blockquote key={i} className="border-l-4 border-[#D85A30] pl-4 italic text-[#5F5E5A] my-2">
            {line.slice(2)}
          </blockquote>
        );
      const bold = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      return <p key={i} className="mb-2 text-[#2C2C2A] leading-relaxed" dangerouslySetInnerHTML={{ __html: bold }} />;
    });

  return (
    <PageWrapper>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex items-center gap-2 text-[#5F5E5A] hover:text-[#2C2C2A] mb-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] rounded-lg px-1"
          >
            <ArrowLeft size={18} />
            <span className="text-sm font-medium">Back</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-[#2C2C2A] mb-2">
                {session.patientName || 'Patient Consultation'}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#5F5E5A]">
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} />
                  {formatDate(session.date)} at {formatTime(session.date)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} />
                  {formatDuration(session.duration)}
                </span>
                <Badge variant={urgencyVariant}>{(session.urgency || 'low').toUpperCase()} URGENCY</Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleToggleSpeak}>
                {isSpeaking ? <Square size={14} /> : <Volume2 size={14} />}
                {isSpeaking ? 'Stop' : 'Listen'}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Export session">
                <Download size={16} />
                Export
              </Button>
              {!confirmDelete ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                  className="text-[#993C1D] hover:!bg-[#FAECE7]"
                >
                  <Trash2 size={16} />
                  Delete
                </Button>
              ) : (
                <div className="flex items-center gap-1.5 bg-[#FAECE7] border border-[#F5C4B3] rounded-xl px-2.5 py-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleDelete}
                    className="!bg-[#993C1D] !px-2.5 !py-1 text-xs"
                  >
                    Confirm Delete
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} className="!px-2 !py-1 text-xs">
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          </div>

          <Card className="mb-6 !p-4">
            <div className="flex flex-wrap gap-4 text-sm text-[#5F5E5A]">
              <span className="flex items-center gap-1.5">
                <User size={15} className="text-[#D85A30]" />
                Patient: <strong className="text-[#2C2C2A]">{session.patientName || 'Walk-in Patient'}</strong>
                {session.patientAge ? ` (${session.patientAge} yrs${session.patientGender ? `, ${session.patientGender}` : ''})` : ''}
              </span>
              {session.village && (
                <span className="flex items-center gap-1.5">
                  <MapPin size={15} className="text-[#D85A30]" />
                  Village: <strong className="text-[#2C2C2A]">{session.village}</strong>
                </span>
              )}
              {session.adminName && (
                <span className="flex items-center gap-1.5">
                  <UserCheck size={15} className="text-[#D85A30]" />
                  Admin: <strong className="text-[#2C2C2A]">{session.adminName}</strong>
                  {session.adminId ? ` (${session.adminId})` : ''}
                </span>
              )}
            </div>
          </Card>

          <div className="space-y-6">
            <Card>
              <h2 className="font-semibold text-[#2C2C2A] mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FFF5EE] flex items-center justify-center text-xs text-[#D85A30] font-bold">P</span>
                Reported Symptoms
              </h2>
              <p className="text-[#2C2C2A] leading-relaxed">{session.transcript}</p>
            </Card>

            <Card>
              <h2 className="font-semibold text-[#2C2C2A] mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FAEEDA] flex items-center justify-center text-xs text-[#BA7517] font-bold">AI</span>
                AI Triage Guidance
              </h2>
              <div className="mb-4">{renderResponse(session.response)}</div>
              <AudioWaveform />
            </Card>

            <div className="text-center">
              <p className="text-xs text-[#888780] mb-3">
                This analysis is for informational & primary screening purposes only and does not replace a doctor's diagnosis.
              </p>
              <Link to="/voice">
                <Button variant="secondary">Start a new session</Button>
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </PageWrapper>
  );
}

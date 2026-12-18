import React, { useReducer, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, RotateCcw, AlertCircle, Volume2, Square, User, Languages, CheckCircle2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { MicButton } from '@/components/ui/MicButton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AudioWaveform } from '@/components/ui/AudioWaveform';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { formatDuration } from '@/utils/formatters';
import { useSession } from '@/context/SessionContext';
import { useAuth } from '@/context/AuthContext';
import { analyzeSymptoms, type UrgencyLevel } from '@/utils/symptomAnalyzer';
import { SUPPORTED_LANGUAGES, speakText, stopSpeaking } from '@/utils/speech';

// Possible steps during a live voice consultation
type SessionState = 'idle' | 'recording' | 'transcribing' | 'thinking' | 'responded' | 'error';

interface State {
  status: SessionState;
  transcript: string;
  response: string;
  urgency: UrgencyLevel;
  conditionLabel: string;
  errorMsg: string;
  elapsed: number;
}

type Action =
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'SET_TRANSCRIPT'; transcript: string }
  | { type: 'START_THINKING' }
  | { type: 'SET_RESPONSE'; response: string; urgency: UrgencyLevel; conditionLabel: string }
  | { type: 'SET_ERROR'; msg: string }
  | { type: 'TICK' }
  | { type: 'RESET' };

const initialState: State = {
  status: 'idle',
  transcript: '',
  response: '',
  urgency: 'low',
  conditionLabel: '',
  errorMsg: '',
  elapsed: 0,
};

/** State machine reducer controlling voice recording, transcription, AI thinking, and response display. */
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'START_RECORDING': return { ...initialState, status: 'recording' };
    case 'STOP_RECORDING': return { ...state, status: 'transcribing' };
    case 'SET_TRANSCRIPT': return { ...state, status: 'idle', transcript: action.transcript };
    case 'START_THINKING': return { ...state, status: 'thinking' };
    case 'SET_RESPONSE':
      return {
        ...state,
        status: 'responded',
        response: action.response,
        urgency: action.urgency,
        conditionLabel: action.conditionLabel,
      };
    case 'SET_ERROR': return { ...state, status: 'error', errorMsg: action.msg };
    case 'TICK': return { ...state, elapsed: state.elapsed + 1 };
    case 'RESET': return initialState;
    default: return state;
  }
}

/**
 * Voice Consultation page (/voice):
 * Records spoken symptoms, analyzes urgency, speaks back guidance, and saves the patient record to MongoDB.
 */
export function VoiceSession() {
  const { admin } = useAuth();
  const { addSession } = useSession();

  const [state, dispatch] = useReducer(reducer, initialState);
  const {
    isRecording,
    liveText,
    language,
    setLanguage,
    speechSupported,
    error: recError,
    startRecording,
    stopRecording,
    resetTranscript,
  } = useAudioRecorder(admin?.preferredLanguage || 'en-IN');

  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Female' | 'Male' | 'Other'>('Female');
  const [village, setVillage] = useState(admin?.location || '');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (admin?.location && !village) setVillage(admin.location);
  }, [admin, village]);

  useEffect(() => {
    if (state.status === 'recording') {
      timerRef.current = setInterval(() => dispatch({ type: 'TICK' }), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.status]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [liveText, state.transcript]);

  // Analyzes the spoken or typed symptom text, displays guidance, and saves to MongoDB
  const runAnalysis = async (textToAnalyze: string, durationSec: number) => {
    const clean = textToAnalyze.trim();
    // Show an error if nothing was spoken or typed
    if (!clean) {
      dispatch({
        type: 'SET_ERROR',
        msg: 'No speech was detected. Please speak clearly near your microphone or type the symptoms directly.',
      });
      return;
    }

    // Switch UI to "thinking" spinner while analyzing symptoms
    dispatch({ type: 'START_THINKING' });
    await new Promise((res) => setTimeout(res, 650));

    // Match symptoms against our triage rules and get urgency + advice
    const triage = analyzeSymptoms(clean, language);
    dispatch({
      type: 'SET_RESPONSE',
      response: triage.response,
      urgency: triage.urgency,
      conditionLabel: triage.conditionLabel,
    });

    // Save this patient consultation to MongoDB (via SessionContext -> POST /api/sessions)
    addSession({
      id: Date.now().toString(),
      date: new Date().toISOString(),
      duration: durationSec,
      transcript: clean,
      response: triage.response,
      symptoms: triage.symptoms,
      patientName: patientName.trim() || 'Walk-in Patient',
      patientAge: patientAge.trim() || undefined,
      patientGender,
      village: village.trim() || admin?.location || undefined,
      urgency: triage.urgency,
      language,
      source: 'voice',
      adminId: admin?.adminId,
      adminName: admin?.fullName,
    });
    // Briefly show a "Saved" confirmation banner
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3500);
  };

  // Starts or stops microphone recording when the big mic button is clicked
  const handleMicClick = async () => {
    stopSpeaking();
    setIsSpeaking(false);

    if (state.status === 'idle' || state.status === 'responded') {
      // Begin a fresh recording
      resetTranscript();
      const started = await startRecording(language);
      if (started) {
        dispatch({ type: 'START_RECORDING' });
      } else {
        dispatch({ type: 'SET_ERROR', msg: 'Could not access your microphone. Please check browser permissions.' });
      }
    } else if (state.status === 'recording') {
      // Stop recording, collect the spoken words, and run symptom triage
      dispatch({ type: 'STOP_RECORDING' });
      const { text } = await stopRecording();
      const finalSpeech = text || liveText;
      dispatch({ type: 'SET_TRANSCRIPT', transcript: finalSpeech });
      if (finalSpeech.trim()) {
        await runAnalysis(finalSpeech, state.elapsed);
      } else {
        dispatch({
          type: 'SET_ERROR',
          msg: recError || 'No words were captured from the microphone. Try speaking clearly or type symptoms manually below.',
        });
      }
    }
  };

  // Runs symptom analysis when the user edits or types symptoms manually and submits
  const handleManualSubmit = async () => {
    if (!state.transcript.trim()) return;
    await runAnalysis(state.transcript, state.elapsed);
  };

  // Resets the voice screen back to idle for the next patient
  const handleReset = () => {
    stopSpeaking();
    setIsSpeaking(false);
    resetTranscript();
    dispatch({ type: 'RESET' });
  };

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const ok = speakText(state.response, language, () => setIsSpeaking(false));
    if (ok) setIsSpeaking(true);
  };

  const handleExport = () => {
    const content = `Vaaksetu Consultation Report — ${new Date().toLocaleString()}\nPatient: ${patientName || 'Walk-in Patient'}${patientAge ? ` (${patientAge} yrs, ${patientGender})` : ''}\nLocation: ${village || 'N/A'}\nAdmin: ${admin ? `${admin.fullName} (${admin.adminId})` : 'Guest'}\nUrgency: ${state.urgency.toUpperCase()}\n\nSymptoms Transcript:\n${state.transcript}\n\nAI Guidance:\n${state.response.replace(/\*\*(.*?)\*\*/g, '$1').replace(/- /g, '• ')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-session-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const micState = isRecording ? 'recording' : state.status === 'transcribing' ? 'processing' : 'idle';
  const displayedTranscript = isRecording ? liveText : state.transcript;

  const urgencyBadgeVariant =
    state.urgency === 'emergency' || state.urgency === 'high' ? 'coral' : state.urgency === 'moderate' ? 'amber' : 'gray';

  const renderLines = (text: string) =>
    text.split('\n').map((line, i) => {
      if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-sm">{line.slice(2)}</li>;
      if (line.startsWith('> '))
        return (
          <blockquote key={i} className="border-l-4 border-[#D85A30] pl-3 italic text-[#5F5E5A] my-2 text-sm">
            {line.slice(2)}
          </blockquote>
        );
      const bold = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      return <p key={i} className="text-sm mb-1" dangerouslySetInnerHTML={{ __html: bold }} />;
    });

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-[#2C2C2A]">Voice Consultation</h1>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Speak naturally in English or Hindi — your speech is transcribed live word-for-word.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-white border border-[#D3D1C7] rounded-xl px-3 py-2">
            <Languages size={16} className="text-[#D85A30]" />
            <label htmlFor="voice-lang" className="text-xs font-medium text-[#5F5E5A]">Speech Language:</label>
            <select
              id="voice-lang"
              value={language}
              disabled={isRecording}
              onChange={(e) => setLanguage(e.target.value)}
              className="text-sm font-medium text-[#2C2C2A] bg-transparent focus:outline-none disabled:opacity-60"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Patient Intake Bar */}
        <Card className="mb-6 !p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#5F5E5A] mb-3">
            <User size={14} className="text-[#D85A30]" />
            Patient Details (saved to Patient Records)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Patient Name (e.g. Sunita)"
              className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                max={120}
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
                placeholder="Age"
                className="w-24 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
              />
              <select
                value={patientGender}
                onChange={(e) => setPatientGender(e.target.value as 'Female' | 'Male' | 'Other')}
                className="flex-1 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Village / Ward"
              className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
            />
            <div className="flex items-center text-xs text-[#5F5E5A] bg-[#F1EFE8] rounded-xl px-3 py-2">
              Admin: <strong className="ml-1 text-[#2C2C2A]">{admin ? `${admin.fullName} (${admin.adminId})` : 'Guest Mode'}</strong>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="flex flex-col items-center min-h-[430px]">
            <div className="text-center mb-5 w-full">
              <p className={`text-3xl font-mono font-semibold ${isRecording ? 'text-[#D85A30]' : 'text-[#888780]'}`}>
                {formatDuration(state.elapsed)}
              </p>
              <p className="text-xs text-[#888780] mt-1">
                {state.status === 'idle' && (speechSupported ? 'Press mic and speak clearly' : 'Live mic unavailable — type symptoms below')}
                {isRecording && 'Listening live... Press mic again to stop & analyse'}
                {state.status === 'transcribing' && 'Finalizing transcript...'}
                {state.status === 'thinking' && 'Analysing symptoms...'}
                {state.status === 'responded' && 'Consultation saved to Patient Records'}
                {state.status === 'error' && 'Could not capture audio'}
              </p>
            </div>

            <MicButton state={micState} onClick={handleMicClick} className="mb-5" />

            {isRecording && (
              <div className="w-full mb-4">
                <AudioWaveform />
              </div>
            )}

            <div ref={transcriptRef} className="w-full flex-1 flex flex-col mb-3">
              <label className="text-xs font-medium text-[#5F5E5A] mb-1.5">
                {isRecording ? 'Live Spoken Transcript:' : 'Spoken / Editable Symptoms:'}
              </label>
              <textarea
                value={displayedTranscript}
                readOnly={isRecording}
                onChange={(e) => dispatch({ type: 'SET_TRANSCRIPT', transcript: e.target.value })}
                placeholder={
                  isRecording
                    ? 'Listening... start speaking now...'
                    : 'Your spoken words will appear here automatically. You can also type or edit symptoms before submitting.'
                }
                rows={4}
                className="w-full flex-1 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3.5 text-sm text-[#2C2C2A] leading-relaxed focus:outline-none focus:border-[#D85A30]"
              />
            </div>

            {recError && state.status !== 'error' && (
              <p className="text-xs text-[#BA7517] w-full mb-2">{recError}</p>
            )}

            {state.status === 'error' && (
              <div className="w-full mb-3">
                <div className="border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-3 flex items-start gap-2.5">
                  <AlertCircle size={18} className="text-[#993C1D] flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-[#993C1D]">{state.errorMsg || recError}</p>
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-auto pt-2 w-full">
              {!isRecording && state.transcript.trim() && (
                <Button variant="primary" className="flex-1 justify-center" onClick={handleManualSubmit}>
                  Analyse Symptoms
                </Button>
              )}
              {(state.status !== 'idle' || state.transcript) && (
                <Button variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw size={14} />
                  Reset
                </Button>
              )}
            </div>
          </Card>

          <Card className="flex flex-col min-h-[430px]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-[#2C2C2A]">AI Triage Response</h2>
                {state.status === 'responded' && (
                  <Badge variant={urgencyBadgeVariant}>{state.urgency.toUpperCase()} URGENCY</Badge>
                )}
              </div>
              {state.status === 'responded' && (
                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={handleToggleSpeak}>
                    {isSpeaking ? <Square size={14} /> : <Volume2 size={14} />}
                    {isSpeaking ? 'Stop' : 'Listen'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Download session">
                    <Download size={16} />
                    Export
                  </Button>
                </div>
              )}
            </div>

            {savedNotice && (
              <div className="mb-3 flex items-center gap-2 text-xs text-[#D85A30] bg-[#FFF5EE] border border-[#F5C4B3] rounded-xl px-3 py-2">
                <CheckCircle2 size={14} />
                Record automatically saved to Patient Records.
              </div>
            )}

            {state.status === 'idle' && !state.response && (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-full bg-[#F1EFE8] flex items-center justify-center mb-3">
                  <Volume2 size={22} className="text-[#D85A30]" />
                </div>
                <p className="text-sm text-[#888780] max-w-xs">
                  Speak into the microphone or enter symptoms on the left to receive triage guidance and audio playback.
                </p>
              </div>
            )}

            <AnimatePresence>
              {state.status === 'thinking' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-xs text-[#888780] mb-3">Analysing symptoms & checking red flags...</p>
                  <TypingIndicator />
                </motion.div>
              )}
            </AnimatePresence>

            {state.status === 'responded' && state.response && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex-1 flex flex-col">
                {state.conditionLabel && (
                  <p className="text-xs font-semibold text-[#D85A30] uppercase tracking-wide mb-2">
                    {state.conditionLabel}
                  </p>
                )}
                <div className="flex-1 bg-[#F1EFE8] rounded-xl p-4 text-[#2C2C2A] leading-relaxed mb-4 overflow-y-auto max-h-72">
                  {renderLines(state.response)}
                </div>
                <AudioWaveform className="mt-auto" />
              </motion.div>
            )}
          </Card>
        </div>
      </div>
    </PageWrapper>
  );
}

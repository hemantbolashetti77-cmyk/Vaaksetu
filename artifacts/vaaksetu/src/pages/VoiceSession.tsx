import React, { useReducer, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, RotateCcw, AlertCircle } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { MicButton } from '@/components/ui/MicButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AudioWaveform } from '@/components/ui/AudioWaveform';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { formatDuration } from '@/utils/formatters';
import { useSession } from '@/context/SessionContext';

type SessionState = 'idle' | 'recording' | 'transcribing' | 'thinking' | 'responded' | 'error';

interface State {
  status: SessionState;
  transcript: string;
  response: string;
  errorMsg: string;
  elapsed: number;
}

type Action =
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'SET_TRANSCRIPT'; transcript: string }
  | { type: 'START_THINKING' }
  | { type: 'SET_RESPONSE'; response: string }
  | { type: 'SET_ERROR'; msg: string }
  | { type: 'TICK' }
  | { type: 'RESET' };

const initialState: State = {
  status: 'idle',
  transcript: '',
  response: '',
  errorMsg: '',
  elapsed: 0,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'START_RECORDING': return { ...initialState, status: 'recording' };
    case 'STOP_RECORDING': return { ...state, status: 'transcribing' };
    case 'SET_TRANSCRIPT': return { ...state, status: 'thinking', transcript: action.transcript };
    case 'START_THINKING': return { ...state, status: 'thinking' };
    case 'SET_RESPONSE': return { ...state, status: 'responded', response: action.response };
    case 'SET_ERROR': return { ...state, status: 'error', errorMsg: action.msg };
    case 'TICK': return { ...state, elapsed: state.elapsed + 1 };
    case 'RESET': return initialState;
    default: return state;
  }
}

const aiResponses = [
  "Based on what you've described, your symptoms suggest **tension-type headaches**, which are among the most common headache disorders.\n\nCommon contributing factors include:\n- Prolonged screen time or poor posture\n- Dehydration or caffeine withdrawal\n- Stress or sleep deprivation\n\n> **Important**: If your headache is sudden and severe (\"thunderclap\"), worsens rapidly, or is accompanied by fever, vision changes, or stiff neck — please seek immediate medical attention.",
  "Your symptoms are consistent with **acid reflux (GERD)**. This condition occurs when stomach acid flows back into the esophagus.\n\nManagement strategies:\n- Avoid trigger foods (spicy, fatty, citrusy)\n- Eat smaller, more frequent meals\n- Avoid lying down within 3 hours of eating\n\n> **Consult a physician** if symptoms persist more than 2 weeks or you notice difficulty swallowing.",
  "The swelling and pain you describe in your knee following physical activity may indicate a **mild sprain or contusion**.\n\nRecommended immediate care:\n- Rest and elevate the leg\n- Apply ice for 20 minutes every 2-3 hours\n- Compression bandage if available\n\n> If pain is severe, you cannot bear weight, or swelling significantly worsens within 24 hours — please consult a physician.",
];

export function VoiceSession() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { isRecording, startRecording, stopRecording, simulateTranscript, error: recError } = useAudioRecorder();
  const { addSession } = useSession();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === 'recording') {
      timerRef.current = setInterval(() => dispatch({ type: 'TICK' }), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [state.status]);

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [state.transcript]);

  const handleMicClick = async () => {
    if (state.status === 'idle') {
      dispatch({ type: 'START_RECORDING' });
      await startRecording();
    } else if (state.status === 'recording') {
      dispatch({ type: 'STOP_RECORDING' });
      const blob = await stopRecording();
      if (!blob) { dispatch({ type: 'SET_ERROR', msg: 'Recording failed. Please try again.' }); return; }
      try {
        const transcript = await simulateTranscript(blob);
        dispatch({ type: 'SET_TRANSCRIPT', transcript });
        await new Promise(res => setTimeout(res, 1800));
        const response = aiResponses[Math.floor(Math.random() * aiResponses.length)];
        dispatch({ type: 'SET_RESPONSE', response });
        addSession({
          id: Date.now().toString(),
          date: new Date().toISOString(),
          duration: state.elapsed,
          transcript,
          response,
          symptoms: transcript.slice(0, 60),
        });
      } catch {
        dispatch({ type: 'SET_ERROR', msg: 'Could not process your recording. Please try again.' });
      }
    }
  };

  const handleManualSubmit = async () => {
    if (!state.transcript.trim()) return;
    dispatch({ type: 'START_THINKING' });
    await new Promise(res => setTimeout(res, 1800));
    const response = aiResponses[Math.floor(Math.random() * aiResponses.length)];
    dispatch({ type: 'SET_RESPONSE', response });
  };

  const handleExport = () => {
    const content = `Vaaksetu Session — ${new Date().toLocaleString()}\n\nYour Symptoms:\n${state.transcript}\n\nAI Response:\n${state.response.replace(/\*\*(.*?)\*\*/g, '$1').replace(/- /g, '• ')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-session-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const micState = state.status === 'recording' ? 'recording' : state.status === 'transcribing' ? 'processing' : 'idle';

  const renderLines = (text: string) => text.split('\n').map((line, i) => {
    if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-sm">{line.slice(2)}</li>;
    if (line.startsWith('> ')) return (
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
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-[#2C2C2A]">Voice Session</h1>
          <p className="text-sm text-[#5F5E5A] mt-1">Press the microphone to begin describing your symptoms.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="flex flex-col items-center min-h-[420px]">
            <div className="text-center mb-6 w-full">
              <p className={`text-3xl font-mono font-semibold ${state.status === 'recording' ? 'text-[#D85A30]' : 'text-[#888780]'}`}>
                {formatDuration(state.elapsed)}
              </p>
              <p className="text-xs text-[#888780] mt-1">
                {state.status === 'idle' && 'Press mic to begin'}
                {state.status === 'recording' && 'Recording...'}
                {state.status === 'transcribing' && 'Converting speech...'}
                {state.status === 'thinking' && 'Analysing your symptoms...'}
                {state.status === 'responded' && 'Analysis complete'}
                {state.status === 'error' && 'Something went wrong'}
              </p>
            </div>

            <MicButton
              state={micState}
              onClick={handleMicClick}
              className="mb-6"
            />

            {state.status === 'recording' && (
              <div className="w-full mb-4">
                <AudioWaveform />
              </div>
            )}

            {(state.transcript || state.status === 'transcribing') && (
              <div
                ref={transcriptRef}
                className="w-full flex-1 bg-[#F1EFE8] rounded-xl p-4 text-sm text-[#2C2C2A] max-h-48 overflow-y-auto leading-relaxed mb-4"
              >
                {state.status === 'transcribing' ? (
                  <p className="text-[#888780] animate-pulse">Transcribing audio...</p>
                ) : (
                  state.transcript
                )}
              </div>
            )}

            {state.status === 'idle' && !state.transcript && (
              <p className="text-sm text-[#888780] text-center">Press mic to start recording your symptoms</p>
            )}

            {state.status === 'error' && (
              <div className="w-full">
                <div className="border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-4 flex items-start gap-3">
                  <AlertCircle size={18} className="text-[#993C1D] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-[#993C1D] font-medium">Error</p>
                    <p className="text-sm text-[#5F5E5A] mt-1">{state.errorMsg || recError}</p>
                  </div>
                </div>
                <Button variant="secondary" className="mt-3 w-full" onClick={() => dispatch({ type: 'RESET' })}>
                  <RotateCcw size={16} />
                  Try again
                </Button>
              </div>
            )}

            {state.status !== 'error' && (
              <div className="flex gap-3 mt-auto pt-4 w-full">
                {state.transcript && state.status === 'idle' && (
                  <Button variant="primary" className="flex-1" onClick={handleManualSubmit}>
                    Submit for Analysis
                  </Button>
                )}
                {state.status !== 'idle' && (
                  <Button variant="ghost" size="sm" onClick={() => dispatch({ type: 'RESET' })}>
                    <RotateCcw size={14} />
                    Reset
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card className="flex flex-col min-h-[420px]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[#2C2C2A]">AI Response</h2>
              {state.status === 'responded' && (
                <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Download session">
                  <Download size={16} />
                  Export
                </Button>
              )}
            </div>

            {state.status === 'idle' && !state.response && (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-full bg-[#F1EFE8] flex items-center justify-center mb-3">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" stroke="#D85A30" strokeWidth="1.5" fill="none"/>
                    <path d="M12 8v4l3 3" stroke="#D85A30" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <p className="text-sm text-[#888780]">Your AI analysis will appear here after you record.</p>
              </div>
            )}

            <AnimatePresence>
              {state.status === 'thinking' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-xs text-[#888780] mb-3">Analysing your symptoms...</p>
                  <TypingIndicator />
                </motion.div>
              )}
            </AnimatePresence>

            {state.status === 'responded' && state.response && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex-1 flex flex-col"
              >
                <div className="flex-1 bg-[#F1EFE8] rounded-xl p-4 text-[#2C2C2A] leading-relaxed mb-4 overflow-y-auto max-h-64">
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

import { useState, useRef, useCallback, useEffect } from 'react';

// Minimal TypeScript shapes for the browser's Web Speech API (Chrome / Edge)
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

/** Finds the browser's SpeechRecognition constructor (standard or webkit-prefixed). */
function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Custom hook that records microphone audio (MediaRecorder) AND converts
 * spoken words into live text (Web Speech API) in the chosen language.
 */
export function useAudioRecorder(defaultLang = 'en-IN') {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [language, setLanguage] = useState(defaultLang);
  const [error, setError] = useState<string | null>(null);
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionConstructor()));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');

  const cleanupMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore abort errors on unmount
      }
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const startRecording = useCallback(
    async (overrideLang?: string) => {
      const activeLang = overrideLang || language;
      setError(null);
      finalTranscriptRef.current = '';
      interimTranscriptRef.current = '';
      setTranscript('');
      setInterimTranscript('');

      const SpeechRec = getSpeechRecognitionConstructor();

      // Request microphone stream first so browser permissions & waveform recording work
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        if (typeof MediaRecorder !== 'undefined') {
          const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) =>
            MediaRecorder.isTypeSupported(m),
          );
          const mediaRecorder = preferredMime
            ? new MediaRecorder(stream, { mimeType: preferredMime })
            : new MediaRecorder(stream);
          mediaRecorderRef.current = mediaRecorder;
          chunksRef.current = [];
          mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunksRef.current.push(e.data);
          };
          mediaRecorder.start(250);
        }
      } catch {
        setError('Microphone access denied. Please allow microphone permissions in your browser.');
        return false;
      }

      if (!SpeechRec) {
        setIsRecording(true);
        setError('Live browser speech recognition is unavailable in this browser. Use Chrome/Edge or type your symptoms below.');
        return true;
      }

      shouldKeepListeningRef.current = true;
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = activeLang;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let newFinal = '';
        let newInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            newFinal += text + ' ';
          } else {
            newInterim += text;
          }
        }

        if (newFinal) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${newFinal}`.replace(/\s+/g, ' ').trim();
          setTranscript(finalTranscriptRef.current);
        }
        interimTranscriptRef.current = newInterim.trim();
        setInterimTranscript(interimTranscriptRef.current);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldKeepListeningRef.current = false;
          setError('Microphone/speech permission was blocked. Please allow mic access and try again.');
        } else if (event.error === 'network') {
          setError('Speech recognition needs an active internet connection in Chrome/Edge. You can also type or edit your transcript.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setError(`Speech recognition error (${event.error}). You can edit the text manually.`);
        }
      };

      recognition.onend = () => {
        // Chrome stops continuous recognition after short silences; restart seamlessly while still recording
        if (shouldKeepListeningRef.current) {
          try {
            recognition.start();
          } catch {
            // ignore InvalidStateError if already restarting
          }
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setError('Could not start speech recognition. Please try again.');
      }
      setIsRecording(true);
      return true;
    },
    [language],
  );

  const stopRecording = useCallback((): Promise<{ blob: Blob | null; text: string }> => {
    shouldKeepListeningRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }

    const combinedText = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.replace(/\s+/g, ' ').trim();
    if (combinedText) {
      finalTranscriptRef.current = combinedText;
      setTranscript(combinedText);
    }
    setInterimTranscript('');

    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current;
      if (!mediaRecorder || mediaRecorder.state === 'inactive') {
        cleanupMedia();
        setIsRecording(false);
        resolve({ blob: null, text: combinedText });
        return;
      }

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const blob = chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: mimeType }) : null;
        cleanupMedia();
        setIsRecording(false);
        resolve({ blob, text: combinedText });
      };

      try {
        mediaRecorder.stop();
      } catch {
        cleanupMedia();
        setIsRecording(false);
        resolve({ blob: null, text: combinedText });
      }
    });
  }, [cleanupMedia]);

  const resetTranscript = useCallback(() => {
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    setError(null);
  }, []);

  const liveText = `${transcript}${interimTranscript ? (transcript ? ' ' : '') + interimTranscript : ''}`.trim();

  return {
    isRecording,
    transcript,
    interimTranscript,
    liveText,
    setTranscript: (value: string) => {
      finalTranscriptRef.current = value;
      setTranscript(value);
    },
    language,
    setLanguage,
    speechSupported,
    error,
    startRecording,
    stopRecording,
    resetTranscript,
  };
}

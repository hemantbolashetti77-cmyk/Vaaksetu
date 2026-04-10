import { useState, useRef, useCallback } from 'react';

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const startRecording = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
    } catch (err) {
      setError('Microphone access denied. Please allow microphone permissions.');
    }
  }, []);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current;
      if (!mediaRecorder) { resolve(null); return; }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        streamRef.current?.getTracks().forEach(t => t.stop());
        setIsRecording(false);
        resolve(blob);
      };

      mediaRecorder.stop();
    });
  }, []);

  const simulateTranscript = useCallback(async (blob: Blob): Promise<string> => {
    await new Promise(res => setTimeout(res, 1200));
    const samples = [
      "I have been experiencing a persistent headache for the past two days, mostly on the left side of my head. It gets worse when I bend over or sneeze.",
      "I feel a burning sensation in my chest after eating, especially spicy or fatty foods. It happens almost every evening.",
      "My right knee has been swollen and painful for about a week. I twisted it while playing basketball.",
    ];
    const result = samples[Math.floor(Math.random() * samples.length)];
    setTranscript(result);
    return result;
  }, []);

  return {
    isRecording,
    transcript,
    setTranscript,
    error,
    startRecording,
    stopRecording,
    simulateTranscript,
  };
}

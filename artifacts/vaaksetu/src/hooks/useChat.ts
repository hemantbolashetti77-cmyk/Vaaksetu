import { useState, useCallback } from 'react';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim()) return;

    const userMsg: Message = {
      id: Math.random().toString(36).slice(2),
      role: 'user',
      content,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);

    try {
      await new Promise(res => setTimeout(res, 1500 + Math.random() * 1000));
      const responses = [
        "Based on your symptoms, this sounds like it could be related to tension headaches. These are commonly caused by stress, dehydration, or poor posture. I recommend staying hydrated, taking short breaks, and if symptoms persist beyond 48 hours, please consult your physician.",
        "The symptoms you're describing — particularly the fatigue and mild discomfort — may suggest vitamin D deficiency, which is quite common. A blood test can confirm this. Meanwhile, ensure you're getting adequate sunlight and consider a balanced diet rich in vitamin D sources.",
        "Thank you for sharing those details. What you're experiencing could be related to seasonal allergies, especially given the time of year. Antihistamines often help. However, if you experience difficulty breathing or severe reactions, seek immediate medical attention.",
      ];
      const aiMsg: Message = {
        id: Math.random().toString(36).slice(2),
        role: 'assistant',
        content: responses[Math.floor(Math.random() * responses.length)],
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch {
      setError('Failed to get a response. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return { messages, isLoading, error, sendMessage, clearMessages };
}

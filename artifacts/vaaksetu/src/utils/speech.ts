export interface LanguageOption {
  code: string;
  label: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en-IN', label: 'English (India)', shortLabel: 'EN' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)', shortLabel: 'HI' },
  { code: 'en-US', label: 'English (US)', shortLabel: 'EN-US' },
  { code: 'mr-IN', label: 'मराठी (Marathi)', shortLabel: 'MR' },
  { code: 'bn-IN', label: 'বাংলা (Bengali)', shortLabel: 'BN' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)', shortLabel: 'TA' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)', shortLabel: 'TE' },
];

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^>\s*/gm, '')
    .replace(/^-\s*/gm, '')
    .replace(/\n+/g, '. ');
}

export function speakText(text: string, lang = 'en-IN', onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
  utterance.lang = lang;
  utterance.rate = 0.98;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

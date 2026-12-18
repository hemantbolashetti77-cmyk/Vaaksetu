import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';

interface AudioWaveformProps {
  audioUrl?: string;
  className?: string;
}

/** Interactive audio waveform player powered by wavesurfer.js for recorded consultations. */
export function AudioWaveform({ audioUrl, className = '' }: AudioWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<import('wavesurfer.js').default | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let ws: import('wavesurfer.js').default | null = null;

    async function init() {
      if (!containerRef.current) return;
      const WaveSurfer = (await import('wavesurfer.js')).default;
      ws = WaveSurfer.create({
        container: containerRef.current,
        waveColor: '#D85A30',
        progressColor: '#993C1D',
        cursorColor: '#D85A30',
        height: 80,
        barWidth: 2,
        barGap: 1,
        barRadius: 2,
        normalize: true,
      });

      if (audioUrl) {
        await ws.load(audioUrl);
      } else {
        const samples = Float32Array.from({ length: 100 }, () => Math.random() * 2 - 1);
        ws.load('', [samples]);
      }

      ws.on('ready', () => {
        setDuration(ws!.getDuration());
        setIsReady(true);
      });

      ws.on('timeupdate', (t: number) => setCurrentTime(t));
      ws.on('play', () => setIsPlaying(true));
      ws.on('pause', () => setIsPlaying(false));
      ws.on('finish', () => setIsPlaying(false));

      wsRef.current = ws;
    }

    init();

    return () => {
      ws?.destroy();
    };
  }, [audioUrl]);

  const togglePlay = () => {
    wsRef.current?.playPause();
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <div className={`bg-white rounded-2xl border border-[#D3D1C7] p-4 ${className}`}>
      <div ref={containerRef} className="mb-3" />
      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          disabled={!isReady}
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          className="w-8 h-8 rounded-full bg-[#D85A30] text-white flex items-center justify-center hover:bg-[#993C1D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] focus-visible:ring-offset-1"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <span className="text-xs text-[#5F5E5A] font-mono">
          {fmt(currentTime)} / {fmt(duration)}
        </span>
      </div>
    </div>
  );
}

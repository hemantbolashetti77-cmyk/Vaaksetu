import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, Download, Calendar, Clock, Mic } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import { fadeUpVariants } from '@/utils/constants';
import { useSession } from '@/context/SessionContext';
import { formatDate, formatTime, formatDuration, truncateText } from '@/utils/formatters';

type FilterType = 'all' | 'week' | 'month';

function isWithinDays(dateStr: string, days: number) {
  const date = new Date(dateStr);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return date > cutoff;
}

function SessionCard({ session, index }: { session: ReturnType<typeof useSession>['sessions'][0]; index: number }) {
  const { ref, isInView } = useScrollAnimation();

  const handleDownload = (e: React.MouseEvent) => {
    e.preventDefault();
    const content = `Vaaksetu Session — ${formatDate(session.date)}\n\nSymptoms:\n${session.transcript}\n\nAI Response:\n${session.response}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-session-${session.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      ref={ref}
      variants={fadeUpVariants}
      initial="hidden"
      animate={isInView ? 'visible' : 'hidden'}
      custom={index}
    >
      <Card hoverable className="flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#888780] mb-1">
              <Calendar size={12} />
              <span>{formatDate(session.date)}</span>
              <span>·</span>
              <span>{formatTime(session.date)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={12} className="text-[#888780]" />
              <span className="text-xs text-[#888780]">{formatDuration(session.duration)}</span>
            </div>
          </div>
          <Badge variant="coral">
            <Mic size={10} className="mr-1" />
            Voice
          </Badge>
        </div>

        <p className="text-sm text-[#2C2C2A] leading-relaxed mb-4 flex-1">
          {truncateText(session.transcript, 120)}
        </p>

        {session.symptoms && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {session.symptoms.split(',').slice(0, 3).map(s => (
              <Badge key={s} variant="gray">{s.trim()}</Badge>
            ))}
          </div>
        )}

        <div className="flex gap-2 mt-auto">
          <Link to={`/history/${session.id}`} className="flex-1">
            <Button variant="secondary" size="sm" className="w-full justify-center">
              <Eye size={14} />
              View
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={handleDownload} aria-label="Download session">
            <Download size={14} />
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}

export function History() {
  const { sessions } = useSession();
  const [filter, setFilter] = useState<FilterType>('all');

  const filtered = sessions.filter(s => {
    if (filter === 'week') return isWithinDays(s.date, 7);
    if (filter === 'month') return isWithinDays(s.date, 30);
    return true;
  });

  const filterButtons: { label: string; value: FilterType }[] = [
    { label: 'All', value: 'all' },
    { label: 'This week', value: 'week' },
    { label: 'This month', value: 'month' },
  ];

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-[#2C2C2A]">Your Sessions</h1>
              <Badge variant="coral">{sessions.length}</Badge>
            </div>
            <p className="text-sm text-[#5F5E5A] mt-1">Review and revisit your past consultations.</p>
          </div>
          <div className="flex items-center gap-1 bg-white border border-[#D3D1C7] rounded-xl p-1">
            {filterButtons.map(f => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] ${
                  filter === f.value
                    ? 'bg-[#D85A30] text-white'
                    : 'text-[#5F5E5A] hover:text-[#2C2C2A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <div className="w-20 h-20 rounded-2xl bg-[#FFF5EE] flex items-center justify-center mx-auto mb-4">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                <rect x="6" y="4" width="28" height="32" rx="4" stroke="#D85A30" strokeWidth="2" fill="none" />
                <path d="M12 14h16M12 20h12M12 26h8" stroke="#D85A30" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-[#2C2C2A] mb-2">No sessions found</h3>
            <p className="text-sm text-[#5F5E5A] mb-6 max-w-xs mx-auto">
              {filter !== 'all'
                ? 'Try a different time filter, or start a new voice session.'
                : "You haven't recorded any sessions yet. Start a session below."}
            </p>
            <Link to="/voice">
              <Button variant="primary">
                <Mic size={16} />
                Start a session
              </Button>
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((session, i) => (
              <SessionCard key={session.id} session={session} index={i} />
            ))}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

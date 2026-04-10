import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Calendar, Clock, AlertCircle } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AudioWaveform } from '@/components/ui/AudioWaveform';
import { useSession } from '@/context/SessionContext';
import { formatDate, formatTime, formatDuration } from '@/utils/formatters';

export function SessionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { sessions } = useSession();

  const session = sessions.find(s => s.id === id);

  if (!session) {
    return (
      <PageWrapper>
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <AlertCircle size={40} className="text-[#D85A30] mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-[#2C2C2A] mb-2">Session not found</h1>
          <p className="text-sm text-[#5F5E5A] mb-6">This session may have been deleted or doesn't exist.</p>
          <Link to="/history">
            <Button variant="primary">Back to History</Button>
          </Link>
        </div>
      </PageWrapper>
    );
  }

  const handleExport = () => {
    const content = `Vaaksetu Session Report\n${'='.repeat(40)}\nDate: ${formatDate(session.date)} at ${formatTime(session.date)}\nDuration: ${formatDuration(session.duration)}\n\nYour Symptoms:\n${'─'.repeat(30)}\n${session.transcript}\n\nAI Analysis:\n${'─'.repeat(30)}\n${session.response.replace(/\*\*(.*?)\*\*/g, '$1').replace(/^- /gm, '• ')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-session-${session.id}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderResponse = (text: string) => text.split('\n').map((line, i) => {
    if (!line.trim()) return <br key={i} />;
    if (line.startsWith('- ')) return <li key={i} className="ml-5 list-disc text-[#2C2C2A]">{line.slice(2)}</li>;
    if (line.startsWith('> ')) return (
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
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex items-center gap-2 text-[#5F5E5A] hover:text-[#2C2C2A] mb-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] rounded-lg px-1"
          >
            <ArrowLeft size={18} />
            <span className="text-sm font-medium">Back</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-semibold text-[#2C2C2A] mb-2">Session Detail</h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#5F5E5A]">
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} />
                  {formatDate(session.date)} at {formatTime(session.date)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} />
                  {formatDuration(session.duration)}
                </span>
                <Badge variant="coral">Voice Session</Badge>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Export session">
              <Download size={16} />
              Export
            </Button>
          </div>

          <div className="space-y-6">
            <Card>
              <h2 className="font-semibold text-[#2C2C2A] mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FFF5EE] flex items-center justify-center text-xs text-[#D85A30] font-bold">Y</span>
                Your Symptoms
              </h2>
              <p className="text-[#2C2C2A] leading-relaxed">{session.transcript}</p>
            </Card>

            <Card>
              <h2 className="font-semibold text-[#2C2C2A] mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FAEEDA] flex items-center justify-center text-xs text-[#BA7517] font-bold">AI</span>
                AI Analysis
              </h2>
              <div className="mb-4">{renderResponse(session.response)}</div>
              <AudioWaveform />
            </Card>

            <div className="text-center">
              <p className="text-xs text-[#888780] mb-3">
                This analysis is for informational purposes only and does not constitute medical advice.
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

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  Download,
  Calendar,
  Clock,
  Mic,
  Trash2,
  Search,
  User,
  MapPin,
  Plus,
  X,
  MessageSquare,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ToastNotification } from '@/components/ui/ToastNotification';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import { fadeUpVariants } from '@/utils/constants';
import { useSession, type Session } from '@/context/SessionContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/useToast';
import { formatDate, formatTime, formatDuration, truncateText } from '@/utils/formatters';
import { analyzeSymptoms, type UrgencyLevel } from '@/utils/symptomAnalyzer';
import { SUPPORTED_LANGUAGES } from '@/utils/speech';

type FilterType = 'all' | 'week' | 'month';
type UrgencyFilter = 'all' | UrgencyLevel;

/** Checks whether a record date falls within the last N days (used for Week/Month filters). */
function isWithinDays(dateStr: string, days: number) {
  const date = new Date(dateStr);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return date > cutoff;
}

/** Displays one patient consultation summary card with View, Download (.txt), and Delete actions. */
function SessionCard({
  session,
  index,
  onDelete,
}: {
  session: Session;
  index: number;
  onDelete: (id: string, name?: string) => void;
}) {
  const { ref, isInView } = useScrollAnimation();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDownload = (e: React.MouseEvent) => {
    e.preventDefault();
    const content = `Vaaksetu Patient Record — ${formatDate(session.date)}\nPatient: ${session.patientName || 'Walk-in Patient'}${session.patientAge ? ` (${session.patientAge} yrs)` : ''}\nLocation: ${session.village || 'N/A'}\nAdmin: ${session.adminName || 'Guest'}\nUrgency: ${(session.urgency || 'low').toUpperCase()}\n\nSymptoms:\n${session.transcript}\n\nAI Guidance:\n${session.response}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaksetu-record-${session.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const urgencyVariant =
    session.urgency === 'emergency' || session.urgency === 'high'
      ? 'coral'
      : session.urgency === 'moderate'
        ? 'amber'
        : 'gray';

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
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-[#2C2C2A] text-sm flex items-center gap-1.5">
                <User size={14} className="text-[#D85A30]" />
                {session.patientName || 'Walk-in Patient'}
              </span>
              {session.patientAge && (
                <span className="text-xs text-[#888780]">
                  ({session.patientAge}y{session.patientGender ? `, ${session.patientGender[0]}` : ''})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#888780]">
              <span className="flex items-center gap-1">
                <Calendar size={12} />
                {formatDate(session.date)} · {formatTime(session.date)}
              </span>
              <span className="flex items-center gap-1">
                <Clock size={12} />
                {formatDuration(session.duration)}
              </span>
              {session.village && (
                <span className="flex items-center gap-1">
                  <MapPin size={12} />
                  {session.village}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant={urgencyVariant}>{(session.urgency || 'low').toUpperCase()}</Badge>
            <span className="text-[11px] text-[#888780] flex items-center gap-1">
              {session.source === 'chat' ? <MessageSquare size={10} /> : <Mic size={10} />}
              {session.source === 'chat' ? 'Chat' : session.source === 'manual' ? 'Manual' : 'Voice'}
            </span>
          </div>
        </div>

        <p className="text-sm text-[#2C2C2A] leading-relaxed mb-3 flex-1">
          {truncateText(session.transcript, 120)}
        </p>

        {session.symptoms && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {session.symptoms.split(',').slice(0, 3).map((s) => (
              <Badge key={s} variant="gray">{s.trim()}</Badge>
            ))}
          </div>
        )}

        {confirmDelete ? (
          <div className="mt-auto flex items-center justify-between gap-2 bg-[#FAECE7] border border-[#F5C4B3] rounded-xl px-3 py-2">
            <span className="text-xs font-medium text-[#993C1D]">Delete this record?</span>
            <div className="flex gap-1.5">
              <Button
                variant="primary"
                size="sm"
                className="!bg-[#993C1D] !px-2.5 !py-1 text-xs"
                onClick={() => onDelete(session.id, session.patientName)}
              >
                Delete
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="!px-2.5 !py-1 text-xs"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-auto">
            <Link to={`/history/${session.id}`} className="flex-1">
              <Button variant="secondary" size="sm" className="w-full justify-center">
                <Eye size={14} />
                View
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleDownload} aria-label="Download patient record" title="Download">
              <Download size={14} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete patient record"
              title="Delete patient record"
              className="text-[#993C1D] hover:!bg-[#FAECE7]"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        )}
      </Card>
    </motion.div>
  );
}

/**
 * Patient Records page (/history):
 * Lists all saved patient consultations from MongoDB with search, urgency/date filters,
 * and a modal form to add manual patient records directly into MongoDB.
 */
export function History() {
  const { sessions, addSession, deleteSession } = useSession();
  const { admin } = useAuth();
  const { toasts, addToast, removeToast } = useToast();

  const [filter, setFilter] = useState<FilterType>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add patient record modal state
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('');
  const [pGender, setPGender] = useState<'Female' | 'Male' | 'Other'>('Female');
  const [pVillage, setPVillage] = useState(admin?.location || '');
  const [pLang, setPLang] = useState(admin?.preferredLanguage || 'en-IN');
  const [pSymptomsText, setPSymptomsText] = useState('');

  const handleDelete = (id: string, name?: string) => {
    deleteSession(id);
    addToast(`Deleted record${name ? ` for ${name}` : ''}.`, 'info');
  };

  const handleCreateRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pSymptomsText.trim()) return;
    const triage = analyzeSymptoms(pSymptomsText, pLang);
    addSession({
      id: Date.now().toString(),
      date: new Date().toISOString(),
      duration: 60,
      patientName: pName.trim(),
      patientAge: pAge.trim() || undefined,
      patientGender: pGender,
      village: pVillage.trim() || admin?.location || undefined,
      urgency: triage.urgency,
      language: pLang,
      source: 'manual',
      adminId: admin?.adminId,
      adminName: admin?.fullName,
      transcript: pSymptomsText.trim(),
      response: triage.response,
      symptoms: triage.symptoms,
    });
    setPName('');
    setPAge('');
    setPSymptomsText('');
    setShowAddModal(false);
    addToast('Patient record added and analysed.', 'success');
  };

  const filtered = sessions.filter((s) => {
    if (filter === 'week' && !isWithinDays(s.date, 7)) return false;
    if (filter === 'month' && !isWithinDays(s.date, 30)) return false;
    if (urgencyFilter !== 'all' && (s.urgency ?? 'low') !== urgencyFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${s.patientName ?? ''} ${s.village ?? ''} ${s.symptoms ?? ''} ${s.transcript}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-[#2C2C2A]">Patient Records</h1>
              <Badge variant="coral">{sessions.length}</Badge>
            </div>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Review, search, export, or delete patient consultations and clinical records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
              <Plus size={15} />
              Add Patient Record
            </Button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col md:flex-row gap-3 mb-7">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#888780]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by patient name, village, or symptoms..."
              className="w-full rounded-xl border border-[#D3D1C7] bg-white pl-10 pr-4 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
            />
          </div>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as UrgencyFilter)}
            aria-label="Filter by urgency"
            className="rounded-xl border border-[#D3D1C7] bg-white px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
          >
            <option value="all">All Urgency</option>
            <option value="emergency">Emergency</option>
            <option value="high">High</option>
            <option value="moderate">Moderate</option>
            <option value="low">Low</option>
          </select>

          <div className="flex items-center gap-1 bg-white border border-[#D3D1C7] rounded-xl p-1">
            {filterButtons.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] ${
                  filter === f.value ? 'bg-[#D85A30] text-white' : 'text-[#5F5E5A] hover:text-[#2C2C2A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-20">
            <div className="w-20 h-20 rounded-2xl bg-[#FFF5EE] flex items-center justify-center mx-auto mb-4">
              <User size={36} className="text-[#D85A30]" />
            </div>
            <h3 className="text-lg font-semibold text-[#2C2C2A] mb-2">No patient records found</h3>
            <p className="text-sm text-[#5F5E5A] mb-6 max-w-xs mx-auto">
              {search || filter !== 'all' || urgencyFilter !== 'all'
                ? 'Try clearing your search or filters, or start a new consultation.'
                : 'No patient records yet. Start a voice session or add a record manually.'}
            </p>
            <Link to="/voice">
              <Button variant="primary">
                <Mic size={16} />
                Start a voice session
              </Button>
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((session, i) => (
              <SessionCard key={session.id} session={session} index={i} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>

      {/* Add Patient Record Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-[#D3D1C7] shadow-xl max-w-lg w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#2C2C2A]">Add Patient Record</h2>
                <button onClick={() => setShowAddModal(false)} aria-label="Close modal" className="text-[#888780] hover:text-[#2C2C2A]">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateRecord} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Patient Name *</label>
                    <input
                      type="text"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      placeholder="Full name"
                      required
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <div className="w-24">
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Age</label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={pAge}
                        onChange={(e) => setPAge(e.target.value)}
                        placeholder="Yrs"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Gender</label>
                      <select
                        value={pGender}
                        onChange={(e) => setPGender(e.target.value as 'Female' | 'Male' | 'Other')}
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Village / Ward</label>
                    <input
                      type="text"
                      value={pVillage}
                      onChange={(e) => setPVillage(e.target.value)}
                      placeholder="Village name"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Language</label>
                    <select
                      value={pLang}
                      onChange={(e) => setPLang(e.target.value)}
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                    >
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Symptoms & Notes *</label>
                  <textarea
                    rows={3}
                    value={pSymptomsText}
                    onChange={(e) => setPSymptomsText(e.target.value)}
                    placeholder="Describe symptoms (e.g. fever since 2 days, headache)..."
                    required
                    className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <Button type="button" variant="ghost" className="flex-1 justify-center" onClick={() => setShowAddModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" className="flex-1 justify-center">
                    Save & Analyse
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ToastNotification toasts={toasts} removeToast={removeToast} />
    </PageWrapper>
  );
}

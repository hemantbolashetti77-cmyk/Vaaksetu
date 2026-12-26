import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardCheck, Plus, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { useOffline } from '@/context/OfflineContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface HouseholdOption {
  _id: string;
  householdId: string;
  headOfFamily: string;
  village: string;
}

interface VisitItem {
  _id: string;
  visitId: string;
  householdId?: HouseholdOption;
  visitDate: string;
  visitPurpose: string;
  healthInfoCollected: string;
  remarks?: string;
  actionTaken?: string;
  nextVisitDate?: string;
  status: 'completed' | 'pending' | 'rescheduled' | 'missed';
}

export function Visits() {
  const { language } = useLanguage();
  const { submitOrQueue } = useOffline();
  const [visits, setVisits] = useState<VisitItem[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [tab, setTab] = useState<'today' | 'pending' | 'all'>('today');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    householdId: '',
    visitDate: todayIso,
    visitPurpose: '',
    healthInfoCollected: '',
    problemsReported: '',
    actionTaken: '',
    nextVisitDate: '',
    status: 'completed' as 'completed' | 'pending',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, hRes] = await Promise.all([
        api.get<{ visits: VisitItem[] }>('/visits'),
        api.get<{ households: HouseholdOption[] }>('/households'),
      ]);
      setVisits(vRes.data.visits || []);
      setHouseholds(hRes.data.households || []);
    } catch {
      setMessage({ type: 'err', text: 'Could not load home visits.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const payload = {
      householdId: form.householdId,
      visitDate: form.visitDate,
      visitPurpose: form.visitPurpose.trim(),
      healthInfoCollected: form.healthInfoCollected.trim(),
      remarks: form.problemsReported.trim(),
      actionTaken: form.actionTaken.trim(),
      nextVisitDate: form.nextVisitDate || undefined,
      status: form.status,
    };

    const res = await submitOrQueue('/visits', payload, 'Home Visit');
    setSaving(false);
    if (res.queued) {
      setMessage({ type: 'ok', text: 'Saved offline — will upload when internet returns.' });
      setShowForm(false);
    } else if (res.synced) {
      setMessage({ type: 'ok', text: 'Home visit saved successfully.' });
      setForm({
        householdId: '',
        visitDate: todayIso,
        visitPurpose: '',
        healthInfoCollected: '',
        problemsReported: '',
        actionTaken: '',
        nextVisitDate: '',
        status: 'completed',
      });
      setShowForm(false);
      await loadData();
    } else {
      setMessage({ type: 'err', text: res.error || 'Could not save visit.' });
    }
  };

  const markDone = async (id: string) => {
    await api.patch(`/visits/${id}`, { status: 'completed', actualVisitDate: new Date().toISOString() });
    setMessage({ type: 'ok', text: 'Visit marked as Completed.' });
    await loadData();
  };

  const todayList = visits.filter((v) => v.visitDate?.slice(0, 10) === todayIso);
  const pendingList = visits.filter((v) => v.status === 'pending' || v.status === 'rescheduled' || v.status === 'missed');
  const visible = tab === 'today' ? todayList : tab === 'pending' ? pendingList : visits;

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <ClipboardCheck size={28} className="text-[#BA7517]" />
              {language === 'kn' ? 'ಮನೆ ಭೇಟಿ' : 'Home Visits'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Record household visits and check today's or pending visits.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowForm((v) => !v)} className="gap-2 text-base">
            <Plus size={20} />
            {showForm ? 'Close Form' : 'Record Home Visit'}
          </Button>
        </div>

        {message && (
          <div className={`rounded-xl border px-4 py-3 text-base flex items-center gap-2 ${message.type === 'ok' ? 'bg-[#E8F5E9] border-[#2D6A4F]/30 text-[#2D6A4F]' : 'bg-[#FAECE7] border-[#993C1D]/30 text-[#993C1D]'}`}>
            {message.type === 'ok' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{message.text}</span>
          </div>
        )}

        {showForm && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40 space-y-4">
            <h2 className="text-xl font-bold text-[#2C2C2A]">Record Household Visit</h2>
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Family Name *</label>
                <select required value={form.householdId} onChange={(e) => setForm({ ...form, householdId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                  <option value="">Choose family...</option>
                  {households.map((h) => (
                    <option key={h._id} value={h._id}>{h.headOfFamily} — {h.village} ({h.householdId})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Visit Date *</label>
                <input type="date" required value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Purpose of Visit *</label>
                <input required value={form.visitPurpose} onChange={(e) => setForm({ ...form, visitPurpose: e.target.value })} placeholder="e.g. Pregnancy check, child vaccine reminder, routine visit" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Health Information Collected</label>
                <textarea rows={2} value={form.healthInfoCollected} onChange={(e) => setForm({ ...form, healthInfoCollected: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Problems Reported</label>
                <input value={form.problemsReported} onChange={(e) => setForm({ ...form, problemsReported: e.target.value })} placeholder="e.g. Fever, weakness, none" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Action Taken</label>
                <input value={form.actionTaken} onChange={(e) => setForm({ ...form, actionTaken: e.target.value })} placeholder="e.g. Advised PHC visit, reminded vaccine" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Next Visit Date</label>
                <input type="date" value={form.nextVisitDate} onChange={(e) => setForm({ ...form, nextVisitDate: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'completed' | 'pending' })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                  <option value="completed">Completed</option>
                  <option value="pending">Pending (Planned)</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex gap-3 pt-2">
                <Button type="submit" variant="primary" size="lg" disabled={saving} className="px-8 text-base">
                  {saving ? 'Saving...' : 'Save Visit'}
                </Button>
                <Button type="button" variant="ghost" size="lg" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        {/* Today / Pending / All Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('today')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border ${tab === 'today' ? 'bg-[#D85A30] text-white border-[#D85A30]' : 'bg-[#FFF5EE] text-[#D85A30] border-[#F5C4B3]'}`}
          >
            Today's Visits ({todayList.length})
          </button>
          <button
            onClick={() => setTab('pending')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border ${tab === 'pending' ? 'bg-[#BA7517] text-white border-[#BA7517]' : 'bg-[#FAEEDA] text-[#854F0B] border-[#FAC775]'}`}
          >
            Pending Visits ({pendingList.length})
          </button>
          <button
            onClick={() => setTab('all')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border ${tab === 'all' ? 'bg-[#2C2C2A] text-white border-[#2C2C2A]' : 'bg-white text-[#2C2C2A] border-[#D3D1C7]'}`}
          >
            All Visits ({visits.length})
          </button>
        </div>

        {loading ? (
          <p className="text-base text-[#5F5E5A]">Loading...</p>
        ) : visible.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            {tab === 'today' ? 'No visits scheduled for today yet.' : 'No visits found in this tab.'}
          </Card>
        ) : (
          <div className="space-y-3">
            {visible.map((v) => {
              const badgeVar = v.status === 'completed' ? 'green' : v.status === 'missed' ? 'coral' : 'amber';
              return (
                <Card key={v._id} hoverable={false} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-[#2C2C2A]">{v.householdId?.headOfFamily || 'Family'}</h3>
                        <Badge variant={badgeVar}>{v.status}</Badge>
                      </div>
                      <p className="text-sm text-[#5F5E5A]">
                        {v.householdId?.village || '—'} · Visit Date: {formatShortDate(v.visitDate)}
                      </p>
                    </div>
                    {v.status !== 'completed' && (
                      <Button size="sm" variant="primary" onClick={() => void markDone(v._id)} className="bg-[#2D6A4F] hover:bg-[#1f4d39]">
                        Mark Completed
                      </Button>
                    )}
                  </div>
                  <p className="text-base text-[#2C2C2A]"><strong>Purpose:</strong> {v.visitPurpose}</p>
                  {v.healthInfoCollected && <p className="text-sm text-[#5F5E5A]"><strong>Health Info:</strong> {v.healthInfoCollected}</p>}
                  {v.remarks && <p className="text-sm text-[#993C1D]"><strong>Problems:</strong> {v.remarks}</p>}
                  {v.actionTaken && <p className="text-sm text-[#2D6A4F]"><strong>Action Taken:</strong> {v.actionTaken}</p>}
                  {v.nextVisitDate && (
                    <p className="text-sm text-[#854F0B] inline-flex items-center gap-1.5 font-medium pt-1">
                      <Calendar size={14} /> Next Visit: {formatShortDate(v.nextVisitDate)}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Visits;

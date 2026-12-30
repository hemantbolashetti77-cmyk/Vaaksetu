import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, Plus, CheckCircle2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useOffline } from '@/context/OfflineContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface MemberOption {
  _id: string;
  memberId: string;
  fullName: string;
}

interface ComplaintItem {
  _id: string;
  complaintId: string;
  memberId?: { fullName: string; memberId: string };
  householdId?: { village: string };
  category: string;
  reportedSymptoms: string;
  reportedDate: string;
  warningSignsChecked: string[];
  urgentGuidanceTriggered: boolean;
  actionTaken: string;
  referralHospital?: string;
  followUpStatus: string;
}

const CATEGORIES = ['Fever', 'Cough', 'Diarrhoea', 'Weakness', 'Pregnancy Warning Sign', 'Child Health Complaint', 'Other'];

export function Complaints() {
  const { submitOrQueue } = useOffline();
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [warningSigns, setWarningSigns] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({
    memberId: '',
    category: 'Fever',
    reportedSymptoms: '',
    reportedDate: new Date().toISOString().slice(0, 10),
    warningSignsChecked: [] as string[],
    actionTaken: '',
    referralHospital: '',
    referralDate: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    const [cRes, mRes, wRes] = await Promise.all([
      api.get<{ complaints: ComplaintItem[] }>('/complaints'),
      api.get<{ members: MemberOption[] }>('/members'),
      api.get<{ warningSigns: string[] }>('/complaints/warning-signs'),
    ]);
    setComplaints(cRes.data.complaints);
    setMembers(mRes.data.members);
    setWarningSigns(wRes.data.warningSigns);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleWarning = (sign: string) => {
    setForm((prev) => ({
      ...prev,
      warningSignsChecked: prev.warningSignsChecked.includes(sign)
        ? prev.warningSignsChecked.filter((s) => s !== sign)
        : [...prev.warningSignsChecked, sign],
    }));
  };

  const hasUrgentSign = form.warningSignsChecked.length > 0 || form.category === 'Pregnancy Warning Sign';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const res = await submitOrQueue('/complaints', form, 'Health complaint log');
    if (res.queued) {
      setMessage('Saved offline — will sync automatically when online.');
    } else if (res.synced) {
      setMessage('Health complaint logged manually.');
      setForm({ ...form, reportedSymptoms: '', warningSignsChecked: [], actionTaken: '', referralHospital: '', referralDate: '', notes: '' });
      void loadData();
    }
  };

  const markResolved = async (id: string) => {
    await api.patch(`/complaints/${id}`, { followUpStatus: 'resolved' });
    void loadData();
  };

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <Badge variant="coral" className="mb-2">Non-Diagnostic Complaint Log</Badge>
          <h1 className="text-2xl font-semibold text-[#2C2C2A] flex items-center gap-2">
            <AlertTriangle size={24} className="text-[#D85A30]" /> Health Complaints &amp; Urgent Referral Checklist
          </h1>
          <p className="text-sm text-[#5F5E5A]">Record reported symptoms, actions taken, and hospital referrals. The system never diagnoses conditions.</p>
        </div>

        {message && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {message}
          </div>
        )}

        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
            <Plus size={16} className="text-[#D85A30]" /> Log Reported Complaint
          </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Member *</label>
              <select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                <option value="">Select member</option>
                {members.map((m) => <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Category *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Reported Date (DD/MM/YYYY) *</label>
              <IndianDateInput required value={form.reportedDate} onChange={(val) => setForm({ ...form, reportedDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs text-[#5F5E5A] mb-1">Reported Symptoms (manual description) *</label>
              <textarea required rows={2} value={form.reportedSymptoms} onChange={(e) => setForm({ ...form, reportedSymptoms: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#5F5E5A] mb-2">Predefined Warning Sign Checklist (check any reported)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {warningSigns.map((sign) => (
                  <label key={sign} className={`flex items-start gap-2 rounded-lg border p-2 text-xs cursor-pointer ${form.warningSignsChecked.includes(sign) ? 'border-[#993C1D] bg-[#FAECE7] text-[#993C1D]' : 'border-[#D3D1C7] bg-white text-[#5F5E5A]'}`}>
                    <input type="checkbox" checked={form.warningSignsChecked.includes(sign)} onChange={() => toggleWarning(sign)} className="mt-0.5" />
                    <span>{sign}</span>
                  </label>
                ))}
              </div>
            </div>

            {hasUrgentSign && (
              <div className="md:col-span-3 rounded-xl border-l-4 border-[#993C1D] bg-[#FAECE7] p-3 text-xs text-[#993C1D]">
                <strong>Predefined Urgent Referral Guidance (Not a Diagnosis):</strong> One or more serious warning signs are selected. Arrange immediate referral to the nearest PHC / CHC / District Hospital for evaluation by a qualified doctor. Do not delay.
              </div>
            )}

            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Action Taken</label>
              <input value={form.actionTaken} onChange={(e) => setForm({ ...form, actionTaken: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Referral Hospital (auto-creates Referral)</label>
              <input placeholder="e.g. Rampur PHC / District Hospital" value={form.referralHospital} onChange={(e) => setForm({ ...form, referralHospital: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs text-[#5F5E5A] mb-1">Referral Date (DD/MM/YYYY)</label>
              <IndianDateInput value={form.referralDate} onChange={(val) => setForm({ ...form, referralDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
            </div>
            <div className="md:col-span-3">
              <Button type="submit" variant="primary">Save Complaint Entry</Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-[#2C2C2A] mb-3">Complaint Records ({complaints.length})</h2>
          <div className="space-y-3">
            {complaints.map((c) => (
              <div key={c._id} className={`rounded-xl border p-4 text-xs flex flex-wrap justify-between gap-3 ${c.urgentGuidanceTriggered ? 'border-[#993C1D]/40 bg-[#FAECE7]/40' : 'border-[#D3D1C7] bg-[#F1EFE8]/60'}`}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[#D85A30]">{c.complaintId}</span>
                    <span className="font-semibold text-[#2C2C2A] text-sm">{c.memberId?.fullName || '—'}</span>
                    <Badge variant={c.urgentGuidanceTriggered ? 'coral' : 'amber'}>{c.category}</Badge>
                    <Badge variant={c.followUpStatus === 'resolved' ? 'green' : 'amber'}>{c.followUpStatus}</Badge>
                  </div>
                  <p className="text-[#2C2C2A]">{c.reportedSymptoms}</p>
                  <p className="text-[#5F5E5A]">Action: {c.actionTaken || '—'} {c.referralHospital ? `| Referred to: ${c.referralHospital}` : ''} | Date: {formatShortDate(c.reportedDate)}</p>
                </div>
                {c.followUpStatus !== 'resolved' && (
                  <Button variant="secondary" size="sm" onClick={() => void markResolved(c._id)}>Mark Resolved</Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </PageWrapper>
  );
}

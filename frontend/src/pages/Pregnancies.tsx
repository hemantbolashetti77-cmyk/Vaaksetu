import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, Plus, CheckCircle2, AlertCircle, X, Calendar, Pill, Syringe, Baby, Stethoscope, Trash2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface HouseholdOption {
  _id: string;
  householdId: string;
  headOfFamily: string;
  village: string;
}

interface MemberOption {
  _id: string;
  memberId: string;
  fullName: string;
  gender: string;
}

interface PregnancyItem {
  _id: string;
  pregnancyId: string;
  memberId?: { _id: string; memberId: string; fullName: string; contactNumber?: string };
  householdId?: { headOfFamily: string; village: string };
  registrationDate: string;
  lmpDate?: string;
  expectedDeliveryDate?: string;
  gestationalAge?: { weeks: number; days: number; trimester: number | null };
  riskFlags?: Array<{ ruleCode: string; title: string; severity: string }>;
  hospitalRegistration?: { hospitalName?: string };
  ancCheckups: Array<{ visitDate: string; bpRecorded?: string; weightKg?: number; hemoglobin?: string; nextCheckupDate?: string; notes?: string }>;
  tdVaccinations?: Array<{ doseName: string; givenDate?: string; dueDate?: string; status: string }>;
  supplementationRecords?: Array<{ supplementType: string; quantityGiven: number; givenDate: string; nextFollowUpDate?: string; prescribedByRef?: string }>;
  deliveryDate?: string;
  deliveryOutcome?: string;
  status: 'active' | 'delivered' | 'closed';
}

function ageToDob(ageStr: string): string {
  const age = Math.max(12, Math.min(60, Number(ageStr) || 25));
  const d = new Date();
  d.setFullYear(d.getFullYear() - age);
  return d.toISOString().slice(0, 10);
}

export function Pregnancies() {
  const { language } = useLanguage();
  const [pregnancies, setPregnancies] = useState<PregnancyItem[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [approvedNotes, setApprovedNotes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [entryMode, setEntryMode] = useState<'new' | 'existing'>('new');
  const [form, setForm] = useState({
    existingMemberId: '',
    womanName: '',
    age: '',
    mobileNumber: '',
    householdId: '',
    registrationDate: new Date().toISOString().slice(0, 10),
    lmpDate: '',
    expectedDeliveryDate: '',
    checkupStatus: 'Regular ANC',
    hospitalName: '',
  });

  const [activeId, setActiveId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<'checkup' | 'tablets' | 'td' | 'delivery' | null>(null);

  const [checkupForm, setCheckupForm] = useState({
    visitDate: new Date().toISOString().slice(0, 10),
    bpRecorded: '',
    weightKg: '',
    hemoglobin: '',
    nextCheckupDate: '',
    notes: '',
  });
  const [tabletForm, setTabletForm] = useState({
    supplementType: 'IFA',
    quantityGiven: '30',
    givenDate: new Date().toISOString().slice(0, 10),
    nextFollowUpDate: '',
    prescribedByRef: '',
    notes: '',
  });
  const [tdForm, setTdForm] = useState({
    doseName: 'Td-1',
    givenDate: new Date().toISOString().slice(0, 10),
    dueDate: '',
    notes: '',
  });
  const [deliveryForm, setDeliveryForm] = useState({
    deliveryDate: new Date().toISOString().slice(0, 10),
    deliveryOutcome: '',
    deliveryLocation: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, hRes, mRes, rRes] = await Promise.all([
        api.get<{ pregnancies: PregnancyItem[] }>('/pregnancies'),
        api.get<{ households: HouseholdOption[] }>('/households'),
        api.get<{ members: MemberOption[] }>('/members', { params: { gender: 'Female' } }),
        api.get<{ rules: Array<{ title: string; description: string }> }>('/rules', { params: { active: 'true' } }),
      ]);
      setPregnancies(pRes.data.pregnancies || []);
      setHouseholds(hRes.data.households || []);
      setMembers(mRes.data.members || []);
      setApprovedNotes((rRes.data.rules || []).slice(0, 2).map((r) => `${r.title}: ${r.description}`));
    } catch {
      setMessage({ type: 'err', text: 'Could not load pregnancy records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      let memberId = form.existingMemberId;
      if (entryMode === 'new') {
        let hhId = form.householdId || households[0]?._id;
        if (!hhId) {
          const hhRes = await api.post<{ household: { _id: string } }>('/households', {
            headOfFamily: form.womanName.trim(),
            village: 'Village',
            address: 'Main Road',
            wardNumber: 'Ward 1',
            contactNumber: form.mobileNumber.trim() || '0000000000',
            familyMemberCount: 1,
          });
          hhId = hhRes.data.household._id;
        }
        const mRes = await api.post<{ member: { _id: string } }>('/members', {
          householdId: hhId,
          fullName: form.womanName.trim(),
          dateOfBirth: ageToDob(form.age),
          gender: 'Female',
          relationshipWithHead: 'Family Member',
          contactNumber: form.mobileNumber.trim(),
          specialCareRequirement: 'Pregnant',
        });
        memberId = mRes.data.member._id;
      }

      await api.post('/pregnancies', {
        memberId,
        registrationDate: form.registrationDate,
        lmpDate: form.lmpDate || undefined,
        expectedDeliveryDate: form.expectedDeliveryDate || undefined,
        hospitalName: form.hospitalName || undefined,
        previousPregnancyHistory: form.checkupStatus,
      });

      setMessage({ type: 'ok', text: 'Pregnant woman registered successfully.' });
      setShowForm(false);
      setForm({
        existingMemberId: '',
        womanName: '',
        age: '',
        mobileNumber: '',
        householdId: '',
        registrationDate: new Date().toISOString().slice(0, 10),
        lmpDate: '',
        expectedDeliveryDate: '',
        checkupStatus: 'Regular ANC',
        hospitalName: '',
      });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not save pregnancy registration.' });
    }
  };

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !actionMode) return;
    setMessage(null);
    try {
      if (actionMode === 'checkup') {
        await api.post(`/pregnancies/${activeId}/anc`, checkupForm);
        setMessage({ type: 'ok', text: 'Pregnancy checkup saved.' });
      } else if (actionMode === 'tablets') {
        await api.post(`/pregnancies/${activeId}/supplements`, {
          ...tabletForm,
          quantityGiven: Number(tabletForm.quantityGiven),
        });
        setMessage({ type: 'ok', text: 'Tablet/supplement record saved.' });
      } else if (actionMode === 'td') {
        await api.post(`/pregnancies/${activeId}/td`, tdForm);
        setMessage({ type: 'ok', text: 'Td vaccination recorded.' });
      } else if (actionMode === 'delivery') {
        await api.patch(`/pregnancies/${activeId}`, {
          deliveryDate: deliveryForm.deliveryDate,
          deliveryOutcome: deliveryForm.deliveryOutcome,
          deliveryLocation: deliveryForm.deliveryLocation,
          status: 'delivered',
        });
        setMessage({ type: 'ok', text: 'Delivery information saved.' });
      }
      setActiveId(null);
      setActionMode(null);
      await loadData();
    } catch {
      setMessage({ type: 'err', text: 'Could not save update.' });
    }
  };

  const handleDeletePregnancy = async (p: PregnancyItem) => {
    const name = p.memberId?.fullName || p.pregnancyId;
    if (!window.confirm(`Delete pregnancy record for ${name} (${p.pregnancyId})? This cannot be undone.`)) {
      return;
    }
    setMessage(null);
    try {
      await api.delete(`/pregnancies/${p._id}`);
      setMessage({ type: 'ok', text: `Deleted pregnancy record for ${name}.` });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not delete pregnancy record.' });
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <HeartPulse size={28} className="text-[#D85A30]" />
              {language === 'kn' ? 'ಗರ್ಭಿಣಿಯರ ಮಾಹಿತಿ' : 'Pregnant Women'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Register pregnant women, record checkups, IFA/calcium tablets, Td vaccines &amp; delivery.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowForm((v) => !v)} className="gap-2 text-base">
            <Plus size={20} />
            {showForm ? 'Close Form' : 'Register Pregnant Woman'}
          </Button>
        </div>

        {/* Approved safety instruction notice */}
        <div className="rounded-xl border border-[#FAC775] bg-[#FAEEDA] px-4 py-3 text-sm text-[#854F0B]">
          <strong>Important:</strong> Record only tablets and supplements prescribed by an authorised doctor or PHC. Never self-prescribe medicines or dosages.
          {approvedNotes.length > 0 && <p className="mt-1 text-xs">{approvedNotes[0]}</p>}
        </div>

        {message && (
          <div className={`rounded-xl border px-4 py-3 text-base flex items-center gap-2 ${message.type === 'ok' ? 'bg-[#E8F5E9] border-[#2D6A4F]/30 text-[#2D6A4F]' : 'bg-[#FAECE7] border-[#993C1D]/30 text-[#993C1D]'}`}>
            {message.type === 'ok' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{message.text}</span>
          </div>
        )}

        {showForm && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-[#2C2C2A]">Pregnancy Registration Form</h2>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={entryMode === 'new' ? 'primary' : 'secondary'} onClick={() => setEntryMode('new')}>
                  New Woman
                </Button>
                <Button type="button" size="sm" variant={entryMode === 'existing' ? 'primary' : 'secondary'} onClick={() => setEntryMode('existing')}>
                  Choose Saved Member
                </Button>
              </div>
            </div>

            <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {entryMode === 'existing' ? (
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Select Woman *</label>
                  <select required value={form.existingMemberId} onChange={(e) => setForm({ ...form, existingMemberId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                    <option value="">Choose woman...</option>
                    {members.map((m) => (
                      <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Woman's Name *</label>
                    <input required value={form.womanName} onChange={(e) => setForm({ ...form, womanName: e.target.value })} placeholder="Full name" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Age *</label>
                    <input type="number" min={12} max={60} required value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="Years" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Mobile Number *</label>
                    <input required value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} placeholder="10-digit number" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Family (optional)</label>
                    <select value={form.householdId} onChange={(e) => setForm({ ...form, householdId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                      <option value="">Default family</option>
                      {households.map((h) => (
                        <option key={h._id} value={h._id}>{h.headOfFamily} ({h.village})</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Registration Date *</label>
                <input type="date" required value={form.registrationDate} onChange={(e) => setForm({ ...form, registrationDate: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Last Menstrual Period (if known)</label>
                <input type="date" value={form.lmpDate} onChange={(e) => setForm({ ...form, lmpDate: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Expected Delivery Date</label>
                <input type="date" value={form.expectedDeliveryDate} onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Current Checkup Status</label>
                <select value={form.checkupStatus} onChange={(e) => setForm({ ...form, checkupStatus: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                  <option>Regular ANC</option>
                  <option>First Visit Pending</option>
                  <option>Next Checkup Due Soon</option>
                  <option>Needs Doctor Review</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Hospital Name</label>
                <input value={form.hospitalName} onChange={(e) => setForm({ ...form, hospitalName: e.target.value })} placeholder="e.g. Rampur PHC" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex gap-3 pt-2">
                <Button type="submit" variant="primary" size="lg" className="px-8 text-base">Save Registration</Button>
                <Button type="button" variant="ghost" size="lg" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        {/* List */}
        {loading ? (
          <p className="text-base text-[#5F5E5A]">Loading...</p>
        ) : pregnancies.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            No pregnant women registered yet.
          </Card>
        ) : (
          <div className="space-y-4">
            {pregnancies.map((p) => {
              const latestAnc = p.ancCheckups[p.ancCheckups.length - 1];
              const isHighRisk = (p.riskFlags?.length ?? 0) > 0;
              return (
                <Card key={p._id} hoverable={false} className="p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={p.memberId ? `/members/${p.memberId._id}` : '#'} className="text-xl font-bold text-[#2C2C2A] hover:text-[#D85A30]">
                          {p.memberId?.fullName || 'Woman'}
                        </Link>
                        <Badge variant={p.status === 'delivered' ? 'green' : isHighRisk ? 'coral' : 'amber'}>
                          {p.status === 'delivered' ? 'Delivered' : isHighRisk ? 'Urgent Doctor Review' : 'Active'}
                        </Badge>
                      </div>
                      <p className="text-sm text-[#5F5E5A] mt-1">
                        {p.pregnancyId} · {p.householdId?.village || '—'} · Hospital: {p.hospitalRegistration?.hospitalName || 'Not set'}
                      </p>
                    </div>
                    <div className="text-left sm:text-right text-sm">
                      {p.gestationalAge && p.status === 'active' && (
                        <p className="font-semibold text-[#D85A30]">Week {p.gestationalAge.weeks} (Trimester {p.gestationalAge.trimester})</p>
                      )}
                      <p className="text-[#5F5E5A]">Due Date: <strong className="text-[#2C2C2A]">{formatShortDate(p.expectedDeliveryDate)}</strong></p>
                    </div>
                  </div>

                  {isHighRisk && p.status === 'active' && (
                    <div className="rounded-xl bg-[#FAECE7] border border-[#993C1D]/30 p-3 text-sm text-[#993C1D]">
                      <strong>Alert — Refer to Doctor:</strong> {p.riskFlags?.map((f) => f.title).join('; ')}
                    </div>
                  )}

                  {latestAnc?.nextCheckupDate && p.status === 'active' && (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-[#FAEEDA] px-3.5 py-2 text-sm text-[#854F0B] font-medium">
                      <Calendar size={16} /> Next Checkup Reminder: {formatShortDate(latestAnc.nextCheckupDate)}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm bg-[#F1EFE8]/60 rounded-xl p-3.5">
                    <div>
                      <p className="text-[#888780] text-xs font-medium">Checkups Done</p>
                      <p className="font-bold text-[#2C2C2A]">{p.ancCheckups.length}</p>
                    </div>
                    <div>
                      <p className="text-[#888780] text-xs font-medium">IFA / Calcium Tablets</p>
                      <p className="font-bold text-[#2C2C2A]">
                        {p.supplementationRecords?.length
                          ? p.supplementationRecords.map((s) => `${s.supplementType} (${s.quantityGiven})`).join(', ')
                          : 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#888780] text-xs font-medium">Td Vaccinations</p>
                      <p className="font-bold text-[#2C2C2A]">
                        {p.tdVaccinations?.length
                          ? p.tdVaccinations.map((td) => `${td.doseName} (${td.status})`).join(', ')
                          : 'None recorded'}
                      </p>
                    </div>
                  </div>

                  {p.deliveryDate && (
                    <div className="rounded-xl bg-[#E8F5E9] px-4 py-2.5 text-sm text-[#2D6A4F] font-medium">
                      Delivered on {formatShortDate(p.deliveryDate)} — {p.deliveryOutcome || 'Recorded'}
                    </div>
                  )}

                  {/* 4 Simple Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => { setActiveId(p._id); setActionMode('checkup'); }} className="gap-1.5">
                      <Stethoscope size={15} /> Record Checkup
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => { setActiveId(p._id); setActionMode('tablets'); }} className="gap-1.5">
                      <Pill size={15} /> Record Tablets (IFA/Calcium)
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => { setActiveId(p._id); setActionMode('td'); }} className="gap-1.5">
                      <Syringe size={15} /> Record Td Vaccine
                    </Button>
                    {p.status === 'active' && (
                      <Button size="sm" variant="secondary" onClick={() => { setActiveId(p._id); setActionMode('delivery'); }} className="gap-1.5">
                        <Baby size={15} /> Record Delivery
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleDeletePregnancy(p)}
                      className="gap-1.5 text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7]"
                    >
                      <Trash2 size={15} /> Delete
                    </Button>
                  </div>

                  {activeId === p._id && actionMode && (
                    <form onSubmit={handleAction} className="border-t border-[#D3D1C7] pt-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-base font-bold text-[#D85A30]">
                          {actionMode === 'checkup' ? 'Record Pregnancy Checkup' : actionMode === 'tablets' ? 'Record Prescribed Tablets / Supplements' : actionMode === 'td' ? 'Record Td Vaccination' : 'Record Delivery Information'}
                        </p>
                        <button type="button" onClick={() => { setActiveId(null); setActionMode(null); }}><X size={18} /></button>
                      </div>

                      {actionMode === 'checkup' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                          <input type="date" required value={checkupForm.visitDate} onChange={(e) => setCheckupForm({ ...checkupForm, visitDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Blood Pressure (e.g. 120/80)" value={checkupForm.bpRecorded} onChange={(e) => setCheckupForm({ ...checkupForm, bpRecorded: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Weight (kg)" type="number" step="0.1" value={checkupForm.weightKg} onChange={(e) => setCheckupForm({ ...checkupForm, weightKg: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Hb (g/dL)" value={checkupForm.hemoglobin} onChange={(e) => setCheckupForm({ ...checkupForm, hemoglobin: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input type="date" title="Next checkup date" value={checkupForm.nextCheckupDate} onChange={(e) => setCheckupForm({ ...checkupForm, nextCheckupDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Notes" value={checkupForm.notes} onChange={(e) => setCheckupForm({ ...checkupForm, notes: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                        </div>
                      )}

                      {actionMode === 'tablets' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                          <select value={tabletForm.supplementType} onChange={(e) => setTabletForm({ ...tabletForm, supplementType: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5">
                            <option value="IFA">IFA Tablets</option>
                            <option value="Calcium">Calcium Tablets</option>
                            <option value="Folic Acid">Folic Acid</option>
                            <option value="Other">Other Prescribed Tablet</option>
                          </select>
                          <input type="number" min={1} required placeholder="Number of tablets" value={tabletForm.quantityGiven} onChange={(e) => setTabletForm({ ...tabletForm, quantityGiven: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input type="date" required value={tabletForm.givenDate} onChange={(e) => setTabletForm({ ...tabletForm, givenDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Doctor / PHC Name" value={tabletForm.prescribedByRef} onChange={(e) => setTabletForm({ ...tabletForm, prescribedByRef: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input type="date" title="Next follow-up date" value={tabletForm.nextFollowUpDate} onChange={(e) => setTabletForm({ ...tabletForm, nextFollowUpDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Notes" value={tabletForm.notes} onChange={(e) => setTabletForm({ ...tabletForm, notes: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                        </div>
                      )}

                      {actionMode === 'td' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                          <select value={tdForm.doseName} onChange={(e) => setTdForm({ ...tdForm, doseName: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5">
                            <option>Td-1</option><option>Td-2</option><option>Td-Booster</option>
                          </select>
                          <input type="date" value={tdForm.givenDate} onChange={(e) => setTdForm({ ...tdForm, givenDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Notes" value={tdForm.notes} onChange={(e) => setTdForm({ ...tdForm, notes: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                        </div>
                      )}

                      {actionMode === 'delivery' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                          <input type="date" required value={deliveryForm.deliveryDate} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryDate: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input required placeholder="Outcome (e.g. Healthy baby girl, 3kg)" value={deliveryForm.deliveryOutcome} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryOutcome: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                          <input placeholder="Hospital / Place" value={deliveryForm.deliveryLocation} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryLocation: e.target.value })} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
                        </div>
                      )}

                      <Button type="submit" variant="primary" size="sm">Save</Button>
                    </form>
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

export default Pregnancies;

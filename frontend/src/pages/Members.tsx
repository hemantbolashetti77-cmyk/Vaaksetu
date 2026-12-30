import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, ArrowRight, Phone, MapPin, Plus, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';

interface HouseholdOption {
  _id: string;
  householdId: string;
  headOfFamily: string;
  village: string;
  contactNumber: string;
}

interface MemberItem {
  _id: string;
  memberId: string;
  fullName: string;
  calculatedAge: number;
  gender: string;
  contactNumber: string;
  specialCareRequirement: string;
  householdId?: { householdId: string; headOfFamily: string; village: string };
}

function ageToDob(ageStr: string): string {
  const age = Math.max(0, Math.min(120, Number(ageStr) || 0));
  const d = new Date();
  d.setFullYear(d.getFullYear() - age);
  return d.toISOString().slice(0, 10);
}

export function Members() {
  const { language } = useLanguage();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    householdId: '',
    fullName: '',
    age: '',
    dateOfBirth: '',
    gender: 'Female' as 'Female' | 'Male' | 'Other',
    relationshipWithHead: 'Family Member',
    contactNumber: '',
    specialCareRequirement: 'None',
  });

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const [memRes, hhRes] = await Promise.all([
        api.get<{ members: MemberItem[] }>('/members', { params: { search: search.trim() || undefined } }),
        api.get<{ households: HouseholdOption[] }>('/households'),
      ]);
      setMembers(memRes.data.members || []);
      setHouseholds(hhRes.data.households || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => void loadMembers(), 200);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const targetHhId = form.householdId || households[0]?._id;
    if (!targetHhId) {
      setMessage({ type: 'err', text: 'Please register at least one family first.' });
      return;
    }
    const dob = form.dateOfBirth || ageToDob(form.age);
    const selectedHh = households.find((h) => h._id === targetHhId);

    setSaving(true);
    try {
      await api.post('/members', {
        householdId: targetHhId,
        fullName: form.fullName.trim(),
        dateOfBirth: dob,
        gender: form.gender,
        relationshipWithHead: form.relationshipWithHead.trim() || 'Family Member',
        contactNumber: form.contactNumber.trim() || selectedHh?.contactNumber || '',
        specialCareRequirement: form.specialCareRequirement,
      });
      setMessage({ type: 'ok', text: `Family member "${form.fullName.trim()}" added successfully.` });
      setForm({
        householdId: '',
        fullName: '',
        age: '',
        dateOfBirth: '',
        gender: 'Female',
        relationshipWithHead: 'Family Member',
        contactNumber: '',
        specialCareRequirement: 'None',
      });
      setShowForm(false);
      await loadMembers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not add family member.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = async (e: React.MouseEvent, m: MemberItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Delete patient "${m.fullName}" (${m.memberId})? This will also delete any linked pregnancy and vaccination records.`)) {
      return;
    }
    setMessage(null);
    try {
      await api.delete(`/members/${m._id}`);
      setMessage({ type: 'ok', text: `Deleted patient "${m.fullName}" and all linked records.` });
      await loadMembers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not delete patient record.' });
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <Users size={28} className="text-[#D85A30]" />
              {language === 'kn' ? 'ರೋಗಿ ದಾಖಲೆಗಳು' : 'Patient Records'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Add family members or search any patient by name or Patient ID.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowForm((v) => !v)} className="gap-2 text-base">
            <Plus size={20} />
            {showForm ? 'Close Form' : 'Add Family Member'}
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
            <h2 className="text-xl font-bold text-[#2C2C2A]">Add Family Member</h2>
            <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Family *</label>
                <select
                  required
                  value={form.householdId || households[0]?._id || ''}
                  onChange={(e) => setForm({ ...form, householdId: e.target.value })}
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                >
                  {households.length === 0 ? (
                    <option value="">No families registered yet</option>
                  ) : (
                    households.map((h) => (
                      <option key={h._id} value={h._id}>
                        {h.headOfFamily} ({h.village} · {h.householdId})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Enter full name"
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Gender *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as 'Female' | 'Male' | 'Other' })}
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Age (years) *</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required={!form.dateOfBirth}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  placeholder="e.g. 26"
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Date of Birth (DD/MM/YYYY, optional)</label>
                <IndianDateInput value={form.dateOfBirth} onChange={(val) => setForm({ ...form, dateOfBirth: val })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Mobile Number</label>
                <input
                  value={form.contactNumber}
                  onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                  placeholder="10-digit mobile (for patient login)"
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Relationship with Head *</label>
                <input
                  required
                  value={form.relationshipWithHead}
                  onChange={(e) => setForm({ ...form, relationshipWithHead: e.target.value })}
                  placeholder="e.g. Wife, Son, Daughter"
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Category</label>
                <select
                  value={form.specialCareRequirement}
                  onChange={(e) => setForm({ ...form, specialCareRequirement: e.target.value })}
                  className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                >
                  <option value="None">General</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Child Under 5">Child Under 5</option>
                  <option value="Lactating">Lactating</option>
                  <option value="Elderly Care">Elderly Care</option>
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex gap-3 pt-2">
                <Button type="submit" variant="primary" size="lg" disabled={saving || households.length === 0} className="px-8 text-base">
                  {saving ? 'Saving...' : 'Save Family Member'}
                </Button>
                <Button type="button" variant="ghost" size="lg" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <div className="relative">
          <Search className="w-5 h-5 text-[#888780] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'kn' ? 'ಹೆಸರು ಅಥವಾ ರೋಗಿ ಐಡಿ (ಉದಾ: MEM-1002)...' : 'Search by patient name or ID (e.g. MEM-1002)...'}
            className="w-full pl-12 pr-4 py-4 rounded-2xl border border-[#D3D1C7] bg-white text-base"
          />
        </div>

        {loading ? (
          <p className="text-base text-[#5F5E5A]">Searching...</p>
        ) : members.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            No patients found. Click <strong>Add Family Member</strong> above or register a family first.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {members.map((m) => (
              <Link key={m._id} to={`/members/${m._id}`} className="block">
                <Card hoverable className="p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-[#D85A30]">{m.memberId}</span>
                      {m.specialCareRequirement !== 'None' && (
                        <Badge variant={m.specialCareRequirement === 'Pregnant' ? 'amber' : 'green'}>
                          {m.specialCareRequirement}
                        </Badge>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-[#2C2C2A]">{m.fullName}</h2>
                    <p className="text-sm text-[#5F5E5A]">
                      {m.calculatedAge} yrs · {m.gender}
                    </p>
                    <div className="flex flex-wrap gap-3 text-xs text-[#5F5E5A] pt-1">
                      <span className="flex items-center gap-1"><MapPin size={13} /> {m.householdId?.village || '—'}</span>
                      {m.contactNumber && <span className="flex items-center gap-1"><Phone size={13} /> {m.contactNumber}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={(e) => void handleDeleteMember(e, m)}
                      className="text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7] px-2.5"
                      title="Delete patient record"
                    >
                      <Trash2 size={15} />
                    </Button>
                    <ArrowRight className="text-[#D85A30]" size={22} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Members;

import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Home, Plus, Search, Users, Phone, MapPin, Trash2, CheckCircle2, AlertCircle, X, Eye } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';

interface AreaWorkerOption {
  label: string;
  area: string;
  village: string;
  wardNumber: string;
  workerId: string;
  workerName: string;
}

interface HouseholdItem {
  _id: string;
  householdId: string;
  headOfFamily: string;
  address: string;
  village: string;
  wardNumber: string;
  contactNumber: string;
  familyMemberCount: number;
  status: 'active' | 'inactive' | 'migrated';
  assignedWorkerId?: { _id?: string; fullName?: string; userCode?: string };
}

interface HouseholdDetail {
  household: HouseholdItem;
  members: Array<{ _id: string; memberId: string; fullName: string; gender: string; dateOfBirth: string; relationshipWithHead: string }>;
}

interface InlineMember {
  fullName: string;
  age: string;
  gender: 'Female' | 'Male' | 'Other';
}

function ageToDob(ageStr: string): string {
  const age = Math.max(0, Math.min(120, Number(ageStr) || 0));
  const d = new Date();
  d.setFullYear(d.getFullYear() - age);
  return d.toISOString().slice(0, 10);
}

function calcAge(dob: string): number {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return Math.max(0, age);
}

export function Households() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const isSupervisor = user?.role === 'supervisor' || user?.role === 'admin';
  const [households, setHouseholds] = useState<HouseholdItem[]>([]);
  const [areaOptions, setAreaOptions] = useState<AreaWorkerOption[]>([]);
  const [selectedAreaKey, setSelectedAreaKey] = useState<string>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [detail, setDetail] = useState<HouseholdDetail | null>(null);
  const [showAddMember, setShowAddMember] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [newMember, setNewMember] = useState({
    fullName: '',
    age: '',
    gender: 'Female' as 'Female' | 'Male' | 'Other',
    relationshipWithHead: 'Family Member',
    contactNumber: '',
    specialCareRequirement: 'None',
  });

  const [form, setForm] = useState({
    headOfFamily: '',
    village: '',
    wardNumber: 'Ward 1',
    houseNumber: '',
    contactNumber: '',
    familyMemberCount: '1',
    assignedWorkerId: '',
  });
  const [members, setMembers] = useState<InlineMember[]>([{ fullName: '', age: '', gender: 'Female' }]);

  const loadHouseholds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ households: HouseholdItem[] }>('/households', {
        params: { search: search.trim() || undefined },
      });
      setHouseholds(res.data.households || []);
    } catch {
      setMessage({ type: 'err', text: 'Could not load families.' });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadHouseholds();
  }, [loadHouseholds]);

  useEffect(() => {
    if (!isSupervisor) return;
    api
      .get<{ users: Array<{ id: string; userCode: string; fullName: string; assignedVillages: string[]; isActive: boolean }> }>('/users', {
        params: { active: 'true' },
      })
      .then((res) => {
        const opts: AreaWorkerOption[] = [];
        for (const w of res.data.users || []) {
          for (const rawArea of w.assignedVillages || []) {
            const parts = rawArea.split(' - ').map((s) => s.trim());
            const village = parts[0] || rawArea;
            const wardNumber = parts[1] || 'Ward 1';
            opts.push({
              label: `${rawArea} — ${w.fullName} (${w.userCode})`,
              area: rawArea,
              village,
              wardNumber,
              workerId: w.id,
              workerName: w.fullName,
            });
          }
        }
        setAreaOptions(opts);
        if (opts.length > 0) {
          setSelectedAreaKey(opts[0].area + '::' + opts[0].workerId);
          setForm((prev) => ({
            ...prev,
            village: opts[0].village,
            wardNumber: opts[0].wardNumber,
            assignedWorkerId: opts[0].workerId,
          }));
        }
      })
      .catch(() => {
        // Ignore if supervisor has no ASHA workers yet
      });
  }, [isSupervisor]);

  const addMemberRow = () => {
    setMembers((prev) => [...prev, { fullName: '', age: '', gender: 'Female' }]);
  };

  const updateMemberRow = (idx: number, field: keyof InlineMember, value: string) => {
    setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const removeMemberRow = (idx: number) => {
    setMembers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const hhRes = await api.post<{ household: HouseholdItem }>('/households', {
        headOfFamily: form.headOfFamily.trim(),
        village: form.village.trim(),
        address: form.houseNumber.trim(),
        wardNumber: form.wardNumber.trim() || 'Ward 1',
        contactNumber: form.contactNumber.trim(),
        familyMemberCount: Math.max(1, Number(form.familyMemberCount) || 1),
        assignedWorkerId: isSupervisor && form.assignedWorkerId ? form.assignedWorkerId : undefined,
      });
      const createdId = hhRes.data.household._id;

      const validMembers = members.filter((m) => m.fullName.trim());
      for (const m of validMembers) {
        await api.post('/members', {
          householdId: createdId,
          fullName: m.fullName.trim(),
          dateOfBirth: ageToDob(m.age),
          gender: m.gender,
          relationshipWithHead: m.fullName.trim().toLowerCase() === form.headOfFamily.trim().toLowerCase() ? 'Self' : 'Family Member',
          contactNumber: form.contactNumber.trim(),
        });
      }

      setMessage({
        type: 'ok',
        text: `Family saved (${hhRes.data.household.householdId})${validMembers.length > 0 ? ` with ${validMembers.length} member(s)` : ''}.`,
      });
      const firstOpt = areaOptions[0];
      setForm({
        headOfFamily: '',
        village: firstOpt ? firstOpt.village : '',
        wardNumber: firstOpt ? firstOpt.wardNumber : 'Ward 1',
        houseNumber: '',
        contactNumber: '',
        familyMemberCount: '1',
        assignedWorkerId: firstOpt ? firstOpt.workerId : '',
      });
      if (firstOpt) setSelectedAreaKey(firstOpt.area + '::' + firstOpt.workerId);
      setMembers([{ fullName: '', age: '', gender: 'Female' }]);
      setShowForm(false);
      await loadHouseholds();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not save family. Please check all fields.' });
    } finally {
      setSaving(false);
    }
  };

  const openFamily = async (id: string) => {
    try {
      const res = await api.get<HouseholdDetail>(`/households/${id}`);
      setDetail(res.data);
      setShowAddMember(false);
      setNewMember((prev) => ({ ...prev, contactNumber: res.data.household.contactNumber || '' }));
    } catch {
      setMessage({ type: 'err', text: 'Could not open family details.' });
    }
  };

  const handleDeleteFamily = async (hh: HouseholdItem) => {
    if (!window.confirm(`Delete family "${hh.headOfFamily}" (${hh.householdId}) and all its members, visits, and records? This cannot be undone.`)) {
      return;
    }
    setMessage(null);
    try {
      await api.delete(`/households/${hh._id}`);
      if (detail?.household._id === hh._id) setDetail(null);
      setMessage({ type: 'ok', text: `Deleted family ${hh.headOfFamily} (${hh.householdId}).` });
      await loadHouseholds();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not delete family.' });
    }
  };

  const handleAddMemberToFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !newMember.fullName.trim()) return;
    setAddingMember(true);
    setMessage(null);
    try {
      await api.post('/members', {
        householdId: detail.household._id,
        fullName: newMember.fullName.trim(),
        dateOfBirth: ageToDob(newMember.age),
        gender: newMember.gender,
        relationshipWithHead: newMember.relationshipWithHead.trim() || 'Family Member',
        contactNumber: newMember.contactNumber.trim() || detail.household.contactNumber,
        specialCareRequirement: newMember.specialCareRequirement,
      });
      setMessage({ type: 'ok', text: `Added ${newMember.fullName.trim()} to ${detail.household.headOfFamily}'s family.` });
      setNewMember({
        fullName: '',
        age: '',
        gender: 'Female',
        relationshipWithHead: 'Family Member',
        contactNumber: detail.household.contactNumber || '',
        specialCareRequirement: 'None',
      });
      setShowAddMember(false);
      await openFamily(detail.household._id);
      await loadHouseholds();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not add family member.' });
    } finally {
      setAddingMember(false);
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <Home size={28} className="text-[#D85A30]" />
              {language === 'kn' ? 'ಕುಟುಂಬ ನೋಂದಣಿ' : 'Register Family'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              {language === 'kn' ? 'ಹೊಸ ಕುಟುಂಬ ಮತ್ತು ಕುಟುಂಬದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ.' : 'Add family details and individual family members.'}
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowForm((v) => !v)} className="gap-2 text-base">
            <Plus size={20} />
            {showForm ? (language === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close Form') : (language === 'kn' ? 'ಹೊಸ ಕುಟುಂಬ ಸೇರಿಸಿ' : 'Add New Family')}
          </Button>
        </div>

        {message && (
          <div className={`rounded-xl border px-4 py-3 text-base flex items-center gap-2 ${message.type === 'ok' ? 'bg-[#E8F5E9] border-[#2D6A4F]/30 text-[#2D6A4F]' : 'bg-[#FAECE7] border-[#993C1D]/30 text-[#993C1D]'}`}>
            {message.type === 'ok' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{message.text}</span>
          </div>
        )}

        {showForm && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40 space-y-6">
            <h2 className="text-xl font-bold text-[#2C2C2A]">
              {language === 'kn' ? 'ಕುಟುಂಬದ ಮಾಹಿತಿ' : 'Family Details'}
            </h2>
            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Family Head Name *</label>
                  <input
                    required
                    value={form.headOfFamily}
                    onChange={(e) => setForm({ ...form, headOfFamily: e.target.value })}
                    placeholder="e.g. Ramesh Verma"
                    className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">
                    {isSupervisor ? 'Assigned Area / Village *' : 'Village *'}
                  </label>
                  {isSupervisor && areaOptions.length > 0 ? (
                    <div className="space-y-2">
                      <select
                        value={selectedAreaKey}
                        onChange={(e) => {
                          const key = e.target.value;
                          setSelectedAreaKey(key);
                          if (key === '__other__') {
                            setForm({ ...form, village: '', wardNumber: 'Ward 1', assignedWorkerId: '' });
                          } else {
                            const found = areaOptions.find((o) => o.area + '::' + o.workerId === key);
                            if (found) {
                              setForm({
                                ...form,
                                village: found.village,
                                wardNumber: found.wardNumber,
                                assignedWorkerId: found.workerId,
                              });
                            }
                          }
                        }}
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                      >
                        {areaOptions.map((o) => (
                          <option key={o.area + '::' + o.workerId} value={o.area + '::' + o.workerId}>
                            {o.label}
                          </option>
                        ))}
                        <option value="__other__">Other / Unassigned Village</option>
                      </select>
                      {selectedAreaKey === '__other__' && (
                        <input
                          required
                          value={form.village}
                          onChange={(e) => setForm({ ...form, village: e.target.value })}
                          placeholder="Enter village name"
                          className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                        />
                      )}
                    </div>
                  ) : (
                    <input
                      required
                      value={form.village}
                      onChange={(e) => setForm({ ...form, village: e.target.value })}
                      placeholder="e.g. Rampur"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">House Number *</label>
                  <input
                    required
                    value={form.houseNumber}
                    onChange={(e) => setForm({ ...form, houseNumber: e.target.value })}
                    placeholder="e.g. House 14"
                    className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Mobile Number *</label>
                  <input
                    required
                    value={form.contactNumber}
                    onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                    placeholder="10-digit number"
                    className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Number of Family Members *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.familyMemberCount}
                    onChange={(e) => setForm({ ...form, familyMemberCount: e.target.value })}
                    className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base"
                  />
                </div>
              </div>

              <div className="border-t border-[#D3D1C7] pt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-[#2C2C2A]">
                    Add Family Members (optional now)
                  </h3>
                  <Button type="button" variant="secondary" size="sm" onClick={addMemberRow} className="gap-1">
                    <Plus size={16} /> Add Another Member
                  </Button>
                </div>

                {members.map((m, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#F1EFE8]/60 rounded-xl p-3">
                    <input
                      placeholder="Member Name"
                      value={m.fullName}
                      onChange={(e) => updateMemberRow(idx, 'fullName', e.target.value)}
                      className="sm:col-span-5 rounded-xl border border-[#D3D1C7] bg-white px-3.5 py-2.5 text-base"
                    />
                    <input
                      type="number"
                      min={0}
                      max={120}
                      placeholder="Age"
                      value={m.age}
                      onChange={(e) => updateMemberRow(idx, 'age', e.target.value)}
                      className="sm:col-span-3 rounded-xl border border-[#D3D1C7] bg-white px-3.5 py-2.5 text-base"
                    />
                    <select
                      value={m.gender}
                      onChange={(e) => updateMemberRow(idx, 'gender', e.target.value)}
                      className="sm:col-span-3 rounded-xl border border-[#D3D1C7] bg-white px-3.5 py-2.5 text-base"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeMemberRow(idx)}
                      className="sm:col-span-1 flex items-center justify-center rounded-xl text-[#993C1D] hover:bg-[#FAECE7] p-2"
                      aria-label="Remove member"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="primary" size="lg" disabled={saving} className="text-base px-8">
                  {saving ? 'Saving...' : 'Save Family'}
                </Button>
                <Button type="button" variant="ghost" size="lg" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="w-5 h-5 text-[#888780] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'kn' ? 'ಹೆಸರು, ಗ್ರಾಮ ಅಥವಾ ಐಡಿಯಿಂದ ಹುಡುಕಿ...' : 'Search family by head name, village, or ID...'}
            className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-[#D3D1C7] bg-white text-base"
          />
        </div>

        {/* Selected Family Details */}
        {detail && (
          <Card hoverable={false} className="p-6 bg-[#FFF5EE]/50 border-[#F5C4B3] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge variant="coral">{detail.household.householdId}</Badge>
                <h2 className="text-xl font-bold text-[#2C2C2A] mt-1">{detail.household.headOfFamily}</h2>
                <p className="text-sm text-[#5F5E5A]">
                  {detail.household.address}, {detail.household.village} · {detail.household.contactNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="primary" size="sm" onClick={() => setShowAddMember((v) => !v)} className="gap-1.5">
                  <Plus size={16} /> {showAddMember ? 'Close' : 'Add Member'}
                </Button>
                <button onClick={() => setDetail(null)} className="p-2 rounded-lg hover:bg-white">
                  <X size={20} />
                </button>
              </div>
            </div>

            {showAddMember && (
              <form onSubmit={handleAddMemberToFamily} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-white rounded-xl border border-[#F5C4B3] p-4">
                <input
                  required
                  placeholder="Member Full Name *"
                  value={newMember.fullName}
                  onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })}
                  className="lg:col-span-2 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  placeholder="Age (yrs) *"
                  value={newMember.age}
                  onChange={(e) => setNewMember({ ...newMember, age: e.target.value })}
                  className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm"
                />
                <select
                  value={newMember.gender}
                  onChange={(e) => setNewMember({ ...newMember, gender: e.target.value as 'Female' | 'Male' | 'Other' })}
                  className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
                <select
                  value={newMember.specialCareRequirement}
                  onChange={(e) => setNewMember({ ...newMember, specialCareRequirement: e.target.value })}
                  className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm"
                >
                  <option value="None">General</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Child Under 5">Child Under 5</option>
                  <option value="Lactating">Lactating</option>
                  <option value="Elderly Care">Elderly Care</option>
                </select>
                <Button type="submit" variant="primary" size="sm" disabled={addingMember} className="w-full justify-center">
                  {addingMember ? 'Saving...' : 'Save Member'}
                </Button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {detail.members.length === 0 ? (
                <p className="text-sm text-[#5F5E5A]">No individual members added yet.</p>
              ) : (
                detail.members.map((m) => (
                  <Link
                    key={m._id}
                    to={`/members/${m._id}`}
                    className="rounded-xl border border-[#D3D1C7] bg-white p-4 hover:border-[#D85A30]"
                  >
                    <p className="text-base font-bold text-[#2C2C2A]">{m.fullName}</p>
                    <p className="text-sm text-[#5F5E5A]">
                      {calcAge(m.dateOfBirth)} yrs · {m.gender} · {m.memberId}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>
        )}

        {/* Simple Family Cards */}
        {loading ? (
          <p className="text-base text-[#5F5E5A]">Loading families...</p>
        ) : households.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            No families found. Click <strong>Add New Family</strong> to register one.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {households.map((hh) => (
              <Card key={hh._id} hoverable={false} className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono font-semibold text-[#D85A30]">{hh.householdId}</span>
                      <Badge variant={hh.status === 'active' ? 'green' : 'gray'}>{hh.status}</Badge>
                    </div>
                    <h3 className="text-xl font-bold text-[#2C2C2A] mt-1">{hh.headOfFamily}</h3>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#2C2C2A] bg-[#F1EFE8] px-3 py-1 rounded-full">
                      <Users size={15} /> {hh.familyMemberCount}
                    </span>
                  </div>
                </div>
                <div className="text-sm text-[#5F5E5A] space-y-1">
                  <p className="flex items-center gap-1.5"><MapPin size={15} className="text-[#D85A30]" /> {hh.address}, {hh.village} ({hh.wardNumber})</p>
                  <p className="flex items-center gap-1.5"><Phone size={15} className="text-[#D85A30]" /> {hh.contactNumber}</p>
                  {hh.assignedWorkerId?.fullName && (
                    <p className="text-xs text-[#2D6A4F] font-medium">
                      ASHA: {hh.assignedWorkerId.fullName} ({hh.assignedWorkerId.userCode})
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void openFamily(hh._id)} className="gap-1.5">
                    <Eye size={15} /> View Members
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleDeleteFamily(hh)}
                    className="gap-1.5 text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7]"
                  >
                    <Trash2 size={15} /> Delete Family
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Households;

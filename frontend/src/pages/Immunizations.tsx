import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Baby, Plus, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface HouseholdOption {
  _id: string;
  headOfFamily: string;
  village: string;
}

interface ChildOption {
  _id: string;
  memberId: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  parentNames?: string;
  contactNumber?: string;
  householdId?: { headOfFamily?: string; village?: string };
}

interface ImmunizationItem {
  _id: string;
  childRecordId: string;
  memberId?: { _id: string; memberId: string; fullName: string; dateOfBirth: string };
  householdId?: { village: string };
  vaccineName: string;
  doseNumber: string;
  vaccinationDate?: string;
  nextDueDate?: string;
  status: 'completed' | 'upcoming' | 'overdue' | 'missed';
}

export function Immunizations() {
  const { language } = useLanguage();
  const [records, setRecords] = useState<ImmunizationItem[]>([]);
  const [children, setChildren] = useState<ChildOption[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [tab, setTab] = useState<'upcoming' | 'pending' | 'completed' | 'polio' | 'children'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [childForm, setChildForm] = useState({
    childName: '',
    dateOfBirth: '',
    parentName: '',
    parentMobile: '',
    gender: 'Female' as 'Female' | 'Male' | 'Other',
    householdId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [immRes, hhRes] = await Promise.all([
        api.get<{ immunizations: ImmunizationItem[]; children?: ChildOption[] }>('/immunizations'),
        api.get<{ households: HouseholdOption[] }>('/households'),
      ]);
      setRecords(immRes.data.immunizations || []);
      setChildren(immRes.data.children || []);
      setHouseholds(hhRes.data.households || []);
    } catch {
      setMessage({ type: 'err', text: 'Could not load vaccination records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRegisterChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      let hhId = childForm.householdId || households[0]?._id;
      if (!hhId) {
        const hhRes = await api.post<{ household: { _id: string } }>('/households', {
          headOfFamily: childForm.parentName.trim(),
          village: 'Village',
          address: 'Main Road',
          wardNumber: 'Ward 1',
          contactNumber: childForm.parentMobile.trim(),
          familyMemberCount: 2,
        });
        hhId = hhRes.data.household._id;
      }

      const memRes = await api.post<{ member: { _id: string } }>('/members', {
        householdId: hhId,
        fullName: childForm.childName.trim(),
        dateOfBirth: childForm.dateOfBirth,
        gender: childForm.gender,
        relationshipWithHead: 'Child',
        contactNumber: childForm.parentMobile.trim(),
        parentNames: childForm.parentName.trim(),
        specialCareRequirement: 'Child Under 5',
      });

      const genRes = await api.post<{ generatedCount: number }>('/immunizations/generate-schedule', {
        memberId: memRes.data.member._id,
      });

      setMessage({
        type: 'ok',
        text: `Child registered! ${genRes.data.generatedCount} vaccination due dates calculated from Date of Birth.`,
      });
      setChildForm({ childName: '', dateOfBirth: '', parentName: '', parentMobile: '', gender: 'Female', householdId: '' });
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not register child.' });
    } finally {
      setSaving(false);
    }
  };

  const markCompleted = async (rec: ImmunizationItem) => {
    if (!window.confirm(`Confirm that ${rec.memberId?.fullName || 'this child'} received ${rec.vaccineName} today?`)) return;
    try {
      await api.patch(`/immunizations/${rec._id}`, {
        status: 'completed',
        vaccinationDate: new Date().toISOString().slice(0, 10),
      });
      setMessage({ type: 'ok', text: `${rec.vaccineName} marked as Completed.` });
      await loadData();
    } catch {
      setMessage({ type: 'err', text: 'Could not update vaccination status.' });
    }
  };

  const deleteChildById = async (childId: string, childName: string) => {
    if (!window.confirm(`Delete child "${childName}"? This will remove the child and all vaccination records from Child Vaccination and Patient Records.`)) {
      return;
    }
    setMessage(null);
    try {
      await api.delete(`/immunizations/child/${childId}?deleteMember=true`);
      setMessage({ type: 'ok', text: `Deleted child ${childName} from Child Vaccination and Patient Records.` });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessage({ type: 'err', text: msg || 'Could not delete child record.' });
    }
  };

  const handleDeleteChild = async (rec: ImmunizationItem) => {
    const childId = rec.memberId?._id;
    const childName = rec.memberId?.fullName || 'this child';
    if (!childId) {
      if (!window.confirm(`Delete vaccination entry ${rec.vaccineName}?`)) return;
      await api.delete(`/immunizations/${rec._id}`);
      await loadData();
      return;
    }
    await deleteChildById(childId, childName);
  };

  const upcomingList = records.filter((r) => r.status === 'upcoming');
  const pendingList = records.filter((r) => r.status === 'overdue' || r.status === 'missed');
  const completedList = records.filter((r) => r.status === 'completed');
  const polioList = records.filter((r) => /opv|polio|ipv/i.test(r.vaccineName));

  const visibleList =
    tab === 'upcoming' ? upcomingList : tab === 'pending' ? pendingList : tab === 'completed' ? completedList : polioList;

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <Baby size={28} className="text-[#2D6A4F]" />
              {language === 'kn' ? 'ಮಕ್ಕಳ ಲಸಿಕೆ' : 'Child Vaccination'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Enter child date of birth to see approved Indian vaccination dates. Mark completed only after actual vaccination.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowForm((v) => !v)} className="gap-2 text-base">
            <Plus size={20} />
            {showForm ? 'Close Form' : 'Register Child'}
          </Button>
        </div>

        {message && (
          <div className={`rounded-xl border px-4 py-3 text-base flex items-center gap-2 ${message.type === 'ok' ? 'bg-[#E8F5E9] border-[#2D6A4F]/30 text-[#2D6A4F]' : 'bg-[#FAECE7] border-[#993C1D]/30 text-[#993C1D]'}`}>
            {message.type === 'ok' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{message.text}</span>
          </div>
        )}

        {showForm && (
          <Card hoverable={false} className="p-6 border-[#2D6A4F]/40 space-y-4">
            <h2 className="text-xl font-bold text-[#2C2C2A]">Register Child (Auto-calculates Due Dates)</h2>
            <form onSubmit={handleRegisterChild} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Child Name *</label>
                <input required value={childForm.childName} onChange={(e) => setChildForm({ ...childForm, childName: e.target.value })} placeholder="Child's full name" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Date of Birth (DD/MM/YYYY) *</label>
                <IndianDateInput required value={childForm.dateOfBirth} onChange={(val) => setChildForm({ ...childForm, dateOfBirth: val })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Gender *</label>
                <select value={childForm.gender} onChange={(e) => setChildForm({ ...childForm, gender: e.target.value as 'Female' | 'Male' | 'Other' })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Parent Name *</label>
                <input required value={childForm.parentName} onChange={(e) => setChildForm({ ...childForm, parentName: e.target.value })} placeholder="Mother or father name" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Parent Mobile Number *</label>
                <input required value={childForm.parentMobile} onChange={(e) => setChildForm({ ...childForm, parentMobile: e.target.value })} placeholder="10-digit number" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1.5">Family (optional)</label>
                <select value={childForm.householdId} onChange={(e) => setChildForm({ ...childForm, householdId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base">
                  <option value="">Default family</option>
                  {households.map((h) => (
                    <option key={h._id} value={h._id}>{h.headOfFamily} ({h.village})</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex gap-3 pt-2">
                <Button type="submit" variant="primary" size="lg" disabled={saving} className="px-8 text-base">
                  {saving ? 'Saving...' : 'Save Child & Calculate Dates'}
                </Button>
                <Button type="button" variant="ghost" size="lg" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        {/* Clear Color-Coded Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('upcoming')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors ${tab === 'upcoming' ? 'bg-[#BA7517] text-white border-[#BA7517]' : 'bg-[#FAEEDA] text-[#854F0B] border-[#FAC775]'}`}
          >
            Upcoming ({upcomingList.length})
          </button>
          <button
            onClick={() => setTab('pending')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors ${tab === 'pending' ? 'bg-[#993C1D] text-white border-[#993C1D]' : 'bg-[#FAECE7] text-[#993C1D] border-[#F5C4B3]'}`}
          >
            Pending / Overdue ({pendingList.length})
          </button>
          <button
            onClick={() => setTab('completed')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors ${tab === 'completed' ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]' : 'bg-[#E8F5E9] text-[#2D6A4F] border-[#2D6A4F]/30'}`}
          >
            Completed ({completedList.length})
          </button>
          <button
            onClick={() => setTab('polio')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors ${tab === 'polio' ? 'bg-[#2C2C2A] text-white border-[#2C2C2A]' : 'bg-white text-[#2C2C2A] border-[#D3D1C7]'}`}
          >
            Polio Dose History ({polioList.length})
          </button>
          <button
            onClick={() => setTab('children')}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors ${tab === 'children' ? 'bg-[#D85A30] text-white border-[#D85A30]' : 'bg-white text-[#2C2C2A] border-[#D3D1C7]'}`}
          >
            Registered Children ({children.length})
          </button>
        </div>

        {/* Simple Vaccination / Children Cards */}
        {loading ? (
          <p className="text-base text-[#5F5E5A]">Loading...</p>
        ) : tab === 'children' ? (
          children.length === 0 ? (
            <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
              No children registered yet.
            </Card>
          ) : (
            <div className="space-y-3">
              {children.map((ch) => (
                <Card key={ch._id} hoverable={false} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-[#D85A30]">{ch.memberId}</span>
                      <Link to={`/members/${ch._id}`} className="text-lg font-bold text-[#2C2C2A] hover:text-[#D85A30]">
                        {ch.fullName}
                      </Link>
                      <Badge variant="green">{ch.gender}</Badge>
                    </div>
                    <p className="text-sm text-[#5F5E5A]">
                      DOB: <strong className="text-[#2C2C2A]">{formatShortDate(ch.dateOfBirth)}</strong>
                      {ch.parentNames ? ` · Parent: ${ch.parentNames}` : ch.householdId?.headOfFamily ? ` · Family: ${ch.householdId.headOfFamily}` : ''}
                      {ch.householdId?.village ? ` · ${ch.householdId.village}` : ''}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void deleteChildById(ch._id, ch.fullName)}
                    className="gap-1.5 text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7] whitespace-nowrap"
                  >
                    <Trash2 size={15} /> Delete Child
                  </Button>
                </Card>
              ))}
            </div>
          )
        ) : visibleList.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            No vaccinations in this list.
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleList.map((rec) => {
              const badgeVariant = rec.status === 'completed' ? 'green' : rec.status === 'upcoming' ? 'amber' : 'coral';
              return (
                <Card key={rec._id} hoverable={false} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={rec.memberId ? `/members/${rec.memberId._id}` : '#'} className="text-lg font-bold text-[#2C2C2A] hover:text-[#D85A30]">
                        {rec.memberId?.fullName || 'Child'}
                      </Link>
                      <Badge variant={badgeVariant}>
                        {rec.status === 'completed' ? 'Completed' : rec.status === 'upcoming' ? 'Upcoming' : 'Pending / Overdue'}
                      </Badge>
                    </div>
                    <p className="text-base font-medium text-[#2C2C2A]">
                      {rec.vaccineName} — <span className="text-[#5F5E5A]">{rec.doseNumber}</span>
                    </p>
                    <p className="text-sm text-[#5F5E5A]">
                      {rec.vaccinationDate
                        ? `Given on: ${formatShortDate(rec.vaccinationDate)}`
                        : `Next Due Date: ${formatShortDate(rec.nextDueDate)}`}
                      {rec.householdId?.village ? ` · ${rec.householdId.village}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {rec.status !== 'completed' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void markCompleted(rec)}
                        className="bg-[#2D6A4F] hover:bg-[#1f4d39] text-white whitespace-nowrap px-5 py-2.5 text-sm"
                      >
                        Mark Completed
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleDeleteChild(rec)}
                      className="gap-1.5 text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7] whitespace-nowrap"
                    >
                      <Trash2 size={15} /> Delete Child
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Immunizations;

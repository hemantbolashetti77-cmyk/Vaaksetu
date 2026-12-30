import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope,
  Plus,
  Search,
  X,
  CheckCircle2,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface MemberOption {
  _id: string;
  memberId: string;
  fullName: string;
  householdId?: { householdId: string; village: string };
}

interface HealthRecordItem {
  _id: string;
  recordId: string;
  memberId?: { _id: string; memberId: string; fullName: string; gender: string };
  householdId?: { householdId: string; headOfFamily: string; village: string };
  reportedCondition: string;
  recordedDate: string;
  screeningDetails?: string;
  bloodPressure?: string;
  temperature?: string;
  weightKg?: number;
  bloodSugar?: string;
  followUpInfo?: string;
  remarks?: string;
  recordedBy?: { fullName: string; userCode: string };
}

export function HealthRecords() {
  const [records, setRecords] = useState<HealthRecordItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [memberFilter, setMemberFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    memberId: '',
    reportedCondition: '',
    recordedDate: new Date().toISOString().slice(0, 10),
    screeningDetails: '',
    bloodPressure: '',
    temperature: '',
    weightKg: '',
    bloodSugar: '',
    followUpInfo: '',
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, memRes] = await Promise.all([
        api.get<{ records: HealthRecordItem[] }>('/health-records', {
          params: { memberId: memberFilter || undefined },
        }),
        api.get<{ members: MemberOption[] }>('/members', { params: { active: 'true' } }),
      ]);
      setRecords(recRes.data.records || []);
      setMembers(memRes.data.members || []);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to load general health records.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [memberFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.post('/health-records', form);
      setShowCreate(false);
      setForm({
        memberId: members[0]?._id || '',
        reportedCondition: '',
        recordedDate: new Date().toISOString().slice(0, 10),
        screeningDetails: '',
        bloodPressure: '',
        temperature: '',
        weightKg: '',
        bloodSugar: '',
        followUpInfo: '',
        remarks: '',
      });
      setFeedback({ type: 'success', message: 'General health observation recorded in MongoDB.' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedback({ type: 'error', message: msg || 'Failed to save health observation.' });
    }
  };

  const visibleRecords = records.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.recordId.toLowerCase().includes(q) ||
      r.reportedCondition.toLowerCase().includes(q) ||
      (r.memberId?.fullName || '').toLowerCase().includes(q) ||
      (r.householdId?.village || '').toLowerCase().includes(q)
    );
  });

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Module 6 • Community Health Observations</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">General Health Records</h1>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Log reported health conditions, vitals, blood pressure readings, and follow-up documentation without automated diagnoses.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setForm((prev) => ({ ...prev, memberId: members[0]?._id || '' }));
              setShowCreate(true);
            }}
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Log Health Record
          </Button>
        </div>

        {feedback && (
          <Card hoverable={false} className="p-4 bg-[#FFF5EE] border-[#F5C4B3] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-[#2C2C2A]">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#D85A30]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#993C1D]" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="text-xs text-[#5F5E5A]">
              Dismiss
            </button>
          </Card>
        )}

        <Card hoverable={false} className="p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-[#888780] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by condition, member name, record ID, or village..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] text-sm"
            />
          </div>
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
          >
            <option value="">All Family Members</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.fullName} ({m.memberId})
              </option>
            ))}
          </select>
        </Card>

        {showCreate && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2C2C2A]">Record Individual Health Observation</h2>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg text-[#5F5E5A] hover:bg-[#F1EFE8]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Family Member *</label>
                <select
                  required
                  value={form.memberId}
                  onChange={(e) => setForm({ ...form, memberId: e.target.value })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select Member</option>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName} ({m.memberId}) — {m.householdId?.village}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Reported Health Condition *</label>
                <input
                  type="text"
                  required
                  value={form.reportedCondition}
                  onChange={(e) => setForm({ ...form, reportedCondition: e.target.value })}
                  placeholder="e.g. Seasonal fever check, BP monitoring"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Date Recorded (DD/MM/YYYY)</label>
                <IndianDateInput
                  value={form.recordedDate}
                  onChange={(val) => setForm({ ...form, recordedDate: val })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Blood Pressure</label>
                <input
                  type="text"
                  value={form.bloodPressure}
                  onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })}
                  placeholder="e.g. 124/82 mmHg"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Temperature</label>
                <input
                  type="text"
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                  placeholder="e.g. 98.6 F"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                    className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Blood Sugar</label>
                  <input
                    type="text"
                    value={form.bloodSugar}
                    onChange={(e) => setForm({ ...form, bloodSugar: e.target.value })}
                    placeholder="mg/dL"
                    className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Screening Details</label>
                <input
                  type="text"
                  value={form.screeningDetails}
                  onChange={(e) => setForm({ ...form, screeningDetails: e.target.value })}
                  placeholder="NCD / RDT screening notes"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Follow-Up Information</label>
                <input
                  type="text"
                  value={form.followUpInfo}
                  onChange={(e) => setForm({ ...form, followUpInfo: e.target.value })}
                  placeholder="PHC checkup advised / next review"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Remarks</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Record
                </Button>
              </div>
            </form>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {loading ? (
            <Card hoverable={false} className="md:col-span-2 p-8 text-center text-sm text-[#5F5E5A]">
              Loading health observations...
            </Card>
          ) : visibleRecords.length === 0 ? (
            <Card hoverable={false} className="md:col-span-2 p-8 text-center text-sm text-[#5F5E5A]">
              No health observations recorded yet.
            </Card>
          ) : (
            visibleRecords.map((rec) => (
              <Card key={rec._id} hoverable={false} className="p-6 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="coral">{rec.recordId}</Badge>
                      <span className="text-xs text-[#888780]">{formatShortDate(rec.recordedDate)}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#2C2C2A] mt-2">{rec.reportedCondition}</h3>
                    <p className="text-xs text-[#5F5E5A]">
                      Member:{' '}
                      {rec.memberId ? (
                        <Link to={`/members/${rec.memberId._id}`} className="font-semibold text-[#D85A30] hover:underline">
                          {rec.memberId.fullName} ({rec.memberId.memberId})
                        </Link>
                      ) : (
                        'Unknown'
                      )}{' '}
                      • {rec.householdId?.village}
                    </p>
                  </div>
                  <Stethoscope className="w-5 h-5 text-[#D85A30]" />
                </div>

                <div className="flex flex-wrap gap-2">
                  {rec.bloodPressure && (
                    <Badge variant="amber">BP: {rec.bloodPressure}</Badge>
                  )}
                  {rec.temperature && <Badge variant="gray">Temp: {rec.temperature}</Badge>}
                  {rec.weightKg !== undefined && <Badge variant="gray">Wt: {rec.weightKg} kg</Badge>}
                  {rec.bloodSugar && <Badge variant="gray">Sugar: {rec.bloodSugar}</Badge>}
                </div>

                {rec.screeningDetails && (
                  <p className="text-xs text-[#2C2C2A] bg-[#F1EFE8]/60 p-3 rounded-xl">
                    <span className="font-semibold">Screening:</span> {rec.screeningDetails}
                  </p>
                )}

                {rec.followUpInfo && (
                  <p className="text-xs text-[#5F5E5A] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#D85A30]" />
                    <span>Follow-up: {rec.followUpInfo}</span>
                  </p>
                )}

                {rec.remarks && <p className="text-xs text-[#5F5E5A]">Remarks: {rec.remarks}</p>}

                <p className="text-[11px] text-[#888780] pt-2 border-t border-[#D3D1C7]">
                  Recorded by {rec.recordedBy?.fullName || 'ASHA Worker'} ({rec.recordedBy?.userCode || 'Staff'})
                </p>
              </Card>
            ))
          )}
        </div>
      </div>
    </PageWrapper>
  );
}

export default HealthRecords;

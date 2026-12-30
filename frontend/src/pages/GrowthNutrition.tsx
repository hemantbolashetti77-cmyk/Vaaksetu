import React, { useEffect, useState, useCallback } from 'react';
import { Activity, Plus, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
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

interface GrowthRecord {
  _id: string;
  growthId: string;
  memberId?: { _id: string; memberId: string; fullName: string };
  subjectType: 'child' | 'pregnant_woman';
  recordedDate: string;
  weightKg?: number;
  heightCm?: number;
  hemoglobinGdL?: number;
  muacCm?: number;
  feedingInfo?: string;
  nutritionCounselling?: string;
  supplementationNotes?: string;
  ruleAdvisory?: string;
}

export function GrowthNutrition() {
  const { submitOrQueue } = useOffline();
  const [records, setRecords] = useState<GrowthRecord[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [filterMember, setFilterMember] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({
    memberId: '',
    subjectType: 'child' as 'child' | 'pregnant_woman',
    recordedDate: new Date().toISOString().slice(0, 10),
    weightKg: '',
    heightCm: '',
    hemoglobinGdL: '',
    muacCm: '',
    feedingInfo: '',
    nutritionCounselling: '',
    supplementationNotes: '',
  });

  const loadData = useCallback(async () => {
    const [gRes, mRes] = await Promise.all([
      api.get<{ records: GrowthRecord[] }>('/growth'),
      api.get<{ members: MemberOption[] }>('/members'),
    ]);
    setRecords(gRes.data.records);
    setMembers(mRes.data.members);
    if (!filterMember && gRes.data.records.length > 0 && gRes.data.records[0].memberId?._id) {
      setFilterMember(gRes.data.records[0].memberId._id);
    }
  }, [filterMember]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const res = await submitOrQueue('/growth', form, 'Growth & nutrition entry');
    if (res.queued) {
      setMessage('Saved offline — will sync automatically when online.');
    } else if (res.synced) {
      setMessage('Growth & nutrition measurement recorded.');
      setForm({ ...form, weightKg: '', heightCm: '', hemoglobinGdL: '', muacCm: '', feedingInfo: '', nutritionCounselling: '', supplementationNotes: '' });
      void loadData();
    }
  };

  const chartData = records
    .filter((r) => !filterMember || r.memberId?._id === filterMember)
    .map((r) => ({
      date: formatShortDate(r.recordedDate),
      weightKg: r.weightKg ?? null,
      heightCm: r.heightCm ?? null,
      hb: r.hemoglobinGdL ?? null,
    }));

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <Badge variant="coral" className="mb-2">Non-Diagnostic Monitoring</Badge>
          <h1 className="text-2xl font-semibold text-[#2C2C2A] flex items-center gap-2">
            <Activity size={24} className="text-[#D85A30]" /> Nutrition &amp; Growth Monitoring
          </h1>
          <p className="text-sm text-[#5F5E5A]">Track child weight/height/MUAC and maternal weight/haemoglobin, feeding information, and nutrition counselling.</p>
        </div>

        <div className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-2.5 text-xs text-[#5F5E5A]">
          Rule-based warnings use predefined approved thresholds (e.g. Hb &lt; 7 / &lt; 11 g/dL, MUAC &lt; 11.5 / &lt; 12.5 cm) strictly for referral/monitoring — never for diagnosing medical conditions.
        </div>

        {message && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {message}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Plus size={16} className="text-[#D85A30]" /> Log Measurement
            </h2>
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Member *</label>
                <select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option value="">Select member</option>
                  {members.map((m) => <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Category *</label>
                <select value={form.subjectType} onChange={(e) => setForm({ ...form, subjectType: e.target.value as 'child' | 'pregnant_woman' })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option value="child">Child Growth</option>
                  <option value="pregnant_woman">Pregnant Woman Nutrition</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Date (DD/MM/YYYY) *</label>
                <IndianDateInput required value={form.recordedDate} onChange={(val) => setForm({ ...form, recordedDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Weight (kg)</label>
                <input type="number" step="0.1" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              {form.subjectType === 'child' ? (
                <>
                  <div>
                    <label className="block text-xs text-[#5F5E5A] mb-1">Height / Length (cm)</label>
                    <input type="number" step="0.1" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5F5E5A] mb-1">MUAC (cm)</label>
                    <input type="number" step="0.1" value={form.muacCm} onChange={(e) => setForm({ ...form, muacCm: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#5F5E5A] mb-1">Haemoglobin (g/dL)</label>
                  <input type="number" step="0.1" value={form.hemoglobinGdL} onChange={(e) => setForm({ ...form, hemoglobinGdL: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#5F5E5A] mb-1">Feeding Information</label>
                <input placeholder="e.g. Exclusive breastfeeding / complementary foods" value={form.feedingInfo} onChange={(e) => setForm({ ...form, feedingInfo: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#5F5E5A] mb-1">Nutrition Counselling Notes</label>
                <input value={form.nutritionCounselling} onChange={(e) => setForm({ ...form, nutritionCounselling: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary">Save Measurement</Button>
              </div>
            </form>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#2C2C2A]">Growth Measurement Chart</h2>
              <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1 text-xs">
                <option value="">All Members</option>
                {members.map((m) => <option key={m._id} value={m._id}>{m.fullName}</option>)}
              </select>
            </div>
            <div className="h-64">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-[#888780]">No measurements for selected member.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#D85A30" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="hb" name="Hb (g/dL)" stroke="#2D6A4F" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-[#2C2C2A] mb-3">Recorded History ({records.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#D3D1C7] text-[#888780]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Member</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Height / MUAC / Hb</th>
                  <th className="py-2 pr-3">Counselling</th>
                  <th className="py-2">Rule Note</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r._id} className="border-b border-[#F1EFE8]">
                    <td className="py-2 pr-3">{formatShortDate(r.recordedDate)}</td>
                    <td className="py-2 pr-3 font-medium text-[#2C2C2A]">{r.memberId?.fullName || '—'}</td>
                    <td className="py-2 pr-3"><Badge variant={r.subjectType === 'child' ? 'green' : 'coral'}>{r.subjectType === 'child' ? 'Child' : 'Maternal'}</Badge></td>
                    <td className="py-2 pr-3">{r.weightKg ? `${r.weightKg} kg` : '—'}</td>
                    <td className="py-2 pr-3">
                      {r.heightCm ? `${r.heightCm} cm` : ''} {r.muacCm ? `MUAC ${r.muacCm}cm` : ''} {r.hemoglobinGdL ? `Hb ${r.hemoglobinGdL} g/dL` : ''}
                    </td>
                    <td className="py-2 pr-3 text-[#5F5E5A]">{r.nutritionCounselling || r.feedingInfo || '—'}</td>
                    <td className="py-2 text-[#993C1D]">{r.ruleAdvisory || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </PageWrapper>
  );
}

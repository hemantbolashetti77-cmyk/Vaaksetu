import React, { useEffect, useState, useCallback } from 'react';
import { Baby, Plus, CheckCircle2 } from 'lucide-react';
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
  gender: string;
}

interface PostnatalRecord {
  _id: string;
  postnatalId: string;
  motherMemberId?: { fullName: string; memberId: string };
  householdId?: { householdId: string; village: string };
  deliveryDate: string;
  deliveryType: string;
  deliveryLocation: string;
  motherHealthStatus: string;
  newbornName?: string;
  newbornGender?: string;
  newbornBirthWeightKg?: number;
  newbornHealthStatus: string;
  breastfeedingInfo: string;
  newbornVaccinationsGiven: string[];
  homeVisits: Array<{ visitLabel: string; visitDate: string; motherHealthStatus: string; newbornHealthStatus: string; breastfeedingStatus?: string; notes?: string }>;
  nextFollowUpDate?: string;
  referralInfo?: string;
  status: string;
}

export function Postnatal() {
  const [records, setRecords] = useState<PostnatalRecord[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [visitTargetId, setVisitTargetId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({
    motherMemberId: '',
    deliveryDate: '',
    deliveryType: 'Normal',
    deliveryLocation: '',
    motherHealthStatus: 'Stable',
    newbornName: '',
    newbornGender: 'Female',
    newbornBirthWeightKg: '',
    newbornHealthStatus: 'Healthy',
    breastfeedingInfo: 'Initiated within 1 hour of birth',
    newbornVaccinationsGiven: 'BCG, OPV-0, Hepatitis B',
    nextFollowUpDate: '',
    referralInfo: '',
  });

  const [visitForm, setVisitForm] = useState({
    visitLabel: 'Day 3 HBNC Visit',
    visitDate: new Date().toISOString().slice(0, 10),
    motherHealthStatus: 'Stable',
    newbornHealthStatus: 'Healthy & Active',
    breastfeedingStatus: 'Exclusive',
    weightKg: '',
    nextFollowUpDate: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    const [pRes, mRes] = await Promise.all([
      api.get<{ records: PostnatalRecord[] }>('/postnatal'),
      api.get<{ members: MemberOption[] }>('/members'),
    ]);
    setRecords(pRes.data.records);
    setMembers(mRes.data.members);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    await api.post('/postnatal', form);
    setMessage('Postnatal record saved successfully.');
    setShowForm(false);
    void loadData();
  };

  const handleAddVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitTargetId) return;
    await api.post(`/postnatal/${visitTargetId}/visits`, visitForm);
    setVisitTargetId(null);
    setMessage('Postnatal home visit recorded.');
    void loadData();
  };

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">HBNC Protocol • Mother &amp; Newborn</Badge>
            <h1 className="text-2xl font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Baby size={24} className="text-[#D85A30]" /> Postnatal Care Tracking
            </h1>
            <p className="text-sm text-[#5F5E5A]">Track deliveries, newborn birth details, breastfeeding, newborn vaccines, and HBNC home visits.</p>
          </div>
          <Button variant="primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={16} /> Register Postnatal Case
          </Button>
        </div>

        <div className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-2.5 text-xs text-[#5F5E5A]">
          Recommended NHM HBNC schedule: Days 3, 7, 14, 21, 28, and 42 (plus Day 1 for home deliveries). All entries are manually confirmed by authorised ASHA workers.
        </div>

        {message && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {message}
          </div>
        )}

        {showForm && (
          <Card>
            <h2 className="text-base font-semibold text-[#2C2C2A] mb-4">New Postnatal Record</h2>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Mother *</label>
                <select required value={form.motherMemberId} onChange={(e) => setForm({ ...form, motherMemberId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option value="">Select mother</option>
                  {members.filter((m) => m.gender === 'Female').map((m) => (
                    <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Delivery Date *</label>
                <IndianDateInput required value={form.deliveryDate} onChange={(val) => setForm({ ...form, deliveryDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Delivery Type</label>
                <select value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option>Normal</option><option>C-Section</option><option>Assisted</option><option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Delivery Location *</label>
                <input required placeholder="e.g. Rampur PHC" value={form.deliveryLocation} onChange={(e) => setForm({ ...form, deliveryLocation: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Mother Health Status</label>
                <input value={form.motherHealthStatus} onChange={(e) => setForm({ ...form, motherHealthStatus: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Newborn Name</label>
                <input value={form.newbornName} onChange={(e) => setForm({ ...form, newbornName: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Birth Weight (kg)</label>
                <input type="number" step="0.1" value={form.newbornBirthWeightKg} onChange={(e) => setForm({ ...form, newbornBirthWeightKg: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Breastfeeding Info</label>
                <input value={form.breastfeedingInfo} onChange={(e) => setForm({ ...form, breastfeedingInfo: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Next Follow-Up Date</label>
                <IndianDateInput value={form.nextFollowUpDate} onChange={(val) => setForm({ ...form, nextFollowUpDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-[#5F5E5A] mb-1">Newborn Vaccines Given (comma-separated)</label>
                <input value={form.newbornVaccinationsGiven} onChange={(e) => setForm({ ...form, newbornVaccinationsGiven: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Referral Info (if any)</label>
                <input value={form.referralInfo} onChange={(e) => setForm({ ...form, referralInfo: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="md:col-span-3 flex gap-2">
                <Button type="submit" variant="primary">Save Postnatal Record</Button>
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        <div className="space-y-4">
          {records.map((rec) => (
            <Card key={rec._id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-[#2C2C2A]">{rec.motherMemberId?.fullName || 'Mother'}</h3>
                    <span className="text-xs font-mono text-[#D85A30]">{rec.postnatalId}</span>
                    <Badge variant={rec.status === 'active' ? 'coral' : 'green'}>{rec.status}</Badge>
                  </div>
                  <p className="text-xs text-[#5F5E5A] mt-0.5">
                    Delivered {formatShortDate(rec.deliveryDate)} · {rec.deliveryType} at {rec.deliveryLocation} · Village: {rec.householdId?.village || '—'}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setVisitTargetId(visitTargetId === rec._id ? null : rec._id)}>
                  <Plus size={14} /> Log HBNC Visit
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-[#F1EFE8] rounded-xl p-3">
                <div><span className="text-[#888780]">Mother Status:</span><p className="font-medium text-[#2C2C2A]">{rec.motherHealthStatus}</p></div>
                <div><span className="text-[#888780]">Newborn:</span><p className="font-medium text-[#2C2C2A]">{rec.newbornName || '—'} {rec.newbornBirthWeightKg ? `(${rec.newbornBirthWeightKg} kg)` : ''}</p></div>
                <div><span className="text-[#888780]">Breastfeeding:</span><p className="font-medium text-[#2C2C2A]">{rec.breastfeedingInfo || '—'}</p></div>
                <div><span className="text-[#888780]">Next Follow-Up:</span><p className="font-medium text-[#D85A30]">{formatShortDate(rec.nextFollowUpDate)}</p></div>
              </div>

              {rec.newbornVaccinationsGiven?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[#888780] mr-1">Birth Vaccines:</span>
                  {rec.newbornVaccinationsGiven.map((v) => <Badge key={v} variant="green">{v}</Badge>)}
                </div>
              )}

              {visitTargetId === rec._id && (
                <form onSubmit={handleAddVisit} className="grid grid-cols-1 md:grid-cols-4 gap-3 border-t border-[#D3D1C7] pt-3 text-xs">
                  <input required placeholder="Visit Label (e.g. Day 14)" value={visitForm.visitLabel} onChange={(e) => setVisitForm({ ...visitForm, visitLabel: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                  <IndianDateInput required value={visitForm.visitDate} onChange={(val) => setVisitForm({ ...visitForm, visitDate: val })} className="w-full rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                  <input placeholder="Mother Status" value={visitForm.motherHealthStatus} onChange={(e) => setVisitForm({ ...visitForm, motherHealthStatus: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                  <input placeholder="Newborn Status" value={visitForm.newbornHealthStatus} onChange={(e) => setVisitForm({ ...visitForm, newbornHealthStatus: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                  <input placeholder="Breastfeeding Status" value={visitForm.breastfeedingStatus} onChange={(e) => setVisitForm({ ...visitForm, breastfeedingStatus: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                  <IndianDateInput value={visitForm.nextFollowUpDate} onChange={(val) => setVisitForm({ ...visitForm, nextFollowUpDate: val })} className="w-full rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" title="Next follow-up date" />
                  <input placeholder="Notes" value={visitForm.notes} onChange={(e) => setVisitForm({ ...visitForm, notes: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5 md:col-span-2" />
                  <Button type="submit" variant="primary" size="sm">Save Visit</Button>
                </form>
              )}

              {rec.homeVisits?.length > 0 && (
                <div className="border-t border-[#F1EFE8] pt-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-[#5F5E5A]">Postnatal Home Visits ({rec.homeVisits.length})</p>
                  {rec.homeVisits.map((hv, idx) => (
                    <div key={idx} className="flex flex-wrap justify-between bg-white border border-[#D3D1C7] rounded-lg px-3 py-1.5 gap-2">
                      <span className="font-medium text-[#2C2C2A]">{hv.visitLabel} · {formatShortDate(hv.visitDate)}</span>
                      <span className="text-[#5F5E5A]">Mother: {hv.motherHealthStatus} | Newborn: {hv.newbornHealthStatus}</span>
                      {hv.notes && <span className="text-[#888780]">{hv.notes}</span>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </PageWrapper>
  );
}

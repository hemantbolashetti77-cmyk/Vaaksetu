import React, { useEffect, useState, useCallback } from 'react';
import { Pill, Plus, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useAuth } from '@/context/AuthContext';
import { useOffline } from '@/context/OfflineContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface CatalogItem {
  _id: string;
  medicineCode: string;
  name: string;
  nameKn?: string;
  category: string;
  unit: string;
  approvedGuidance: string;
  requiresPrescriptionRef: boolean;
}

interface DistributionItem {
  _id: string;
  distributionId: string;
  memberId?: { fullName: string; memberId: string };
  householdId?: { householdId: string; village: string };
  medicineName: string;
  quantityGiven: number;
  unit: string;
  distributedDate: string;
  nextFollowUpDate?: string;
  prescribedByRef?: string;
  notes?: string;
}

interface MemberOption {
  _id: string;
  memberId: string;
  fullName: string;
}

export function Medicines() {
  const { user } = useAuth();
  const { submitOrQueue } = useOffline();
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [distributions, setDistributions] = useState<DistributionItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    memberId: '',
    medicineId: '',
    quantityGiven: '30',
    distributedDate: new Date().toISOString().slice(0, 10),
    nextFollowUpDate: '',
    prescribedByRef: '',
    notes: '',
  });

  const [catForm, setCatForm] = useState({ name: '', nameKn: '', category: 'Supplement', unit: 'tablets', approvedGuidance: '', requiresPrescriptionRef: false });

  const loadData = useCallback(async () => {
    const [cRes, dRes, mRes] = await Promise.all([
      api.get<{ catalog: CatalogItem[] }>('/medicines/catalog'),
      api.get<{ distributions: DistributionItem[] }>('/medicines/distributions'),
      api.get<{ members: MemberOption[] }>('/members'),
    ]);
    setCatalog(cRes.data.catalog);
    setDistributions(dRes.data.distributions);
    setMembers(mRes.data.members);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedMed = catalog.find((c) => c._id === form.medicineId);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const res = await submitOrQueue(
      '/medicines/distributions',
      { ...form, quantityGiven: Number(form.quantityGiven) },
      'Medicine distribution log',
    );
    if (res.queued) {
      setMessage('Saved offline — will sync automatically when online.');
    } else if (res.synced) {
      setMessage('Medicine/supplement handout recorded manually.');
      setForm({ ...form, quantityGiven: '30', prescribedByRef: '', notes: '', nextFollowUpDate: '' });
      void loadData();
    } else {
      setError(res.error || 'Could not record distribution.');
    }
  };

  const handleAddCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/medicines/catalog', catForm);
    setCatForm({ name: '', nameKn: '', category: 'Supplement', unit: 'tablets', approvedGuidance: '', requiresPrescriptionRef: false });
    setMessage('Added item to approved medicine catalog.');
    void loadData();
  };

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <Badge variant="coral" className="mb-2">Manual Recording Only</Badge>
          <h1 className="text-2xl font-semibold text-[#2C2C2A] flex items-center gap-2">
            <Pill size={24} className="text-[#D85A30]" /> Medicine &amp; Supplement Distribution
          </h1>
          <p className="text-sm text-[#5F5E5A]">Record actual IFA, Calcium, ORS, Zinc, and approved handouts confirmed by authorised PHC professionals.</p>
        </div>

        <div className="rounded-xl border border-[#BA7517]/40 bg-[#FAEEDA] px-4 py-3 text-xs text-[#854F0B] flex items-start gap-2">
          <ShieldAlert size={16} className="flex-shrink-0 mt-0.5" />
          <span><strong>Healthcare Safety Rule:</strong> Vaaksetu never prescribes medicines or calculates personalised dosages. Record only handouts authorised by a qualified doctor/PHC schedule.</span>
        </div>

        {message && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {message}
          </div>
        )}
        {error && <div className="rounded-xl bg-[#FAECE7] border border-[#993C1D]/30 px-4 py-2.5 text-sm text-[#993C1D]">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Plus size={16} className="text-[#D85A30]" /> Record Handout
            </h2>
            <form onSubmit={handleRecord} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Patient / Member *</label>
                <select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option value="">Select member</option>
                  {members.map((m) => <option key={m._id} value={m._id}>{m.fullName} ({m.memberId})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Approved Item *</label>
                <select required value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                  <option value="">Select medicine / supplement</option>
                  {catalog.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.unit})</option>)}
                </select>
              </div>
              {selectedMed && (
                <div className="sm:col-span-2 text-xs bg-[#F1EFE8] rounded-lg px-3 py-2 text-[#5F5E5A]">
                  <strong>Approved Guidance:</strong> {selectedMed.approvedGuidance}
                  {selectedMed.requiresPrescriptionRef && <span className="ml-2 text-[#993C1D] font-semibold">(Doctor/PHC reference required)</span>}
                </div>
              )}
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Quantity Given ({selectedMed?.unit || 'units'}) *</label>
                <input type="number" min="1" required value={form.quantityGiven} onChange={(e) => setForm({ ...form, quantityGiven: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Date Given (DD/MM/YYYY) *</label>
                <IndianDateInput required value={form.distributedDate} onChange={(val) => setForm({ ...form, distributedDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Authorised Prescription / PHC Ref</label>
                <input placeholder="e.g. PHC MO Dr. Rao" required={selectedMed?.requiresPrescriptionRef} value={form.prescribedByRef} onChange={(e) => setForm({ ...form, prescribedByRef: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs text-[#5F5E5A] mb-1">Next Follow-Up Date (DD/MM/YYYY)</label>
                <IndianDateInput value={form.nextFollowUpDate} onChange={(val) => setForm({ ...form, nextFollowUpDate: val })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#5F5E5A] mb-1">Notes</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary">Record Handout</Button>
              </div>
            </form>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-[#2C2C2A]">Approved Catalog ({catalog.length})</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
              {catalog.map((c) => (
                <div key={c._id} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-2.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#2C2C2A]">{c.name}</span>
                    <Badge variant="amber">{c.category}</Badge>
                  </div>
                  <p className="text-[#5F5E5A] mt-0.5">{c.approvedGuidance}</p>
                </div>
              ))}
            </div>
            {user?.role === 'admin' && (
              <form onSubmit={handleAddCatalog} className="border-t border-[#D3D1C7] pt-3 space-y-2 text-xs">
                <p className="font-semibold text-[#2C2C2A]">Add Catalog Item (Admin)</p>
                <input required placeholder="Item name" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={catForm.category} onChange={(e) => setCatForm({ ...catForm, category: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2 py-1.5">
                    <option>Supplement</option><option>Essential Medicine</option><option>ORS / Zinc</option><option>Vitamin</option><option>Other</option>
                  </select>
                  <input placeholder="Unit" value={catForm.unit} onChange={(e) => setCatForm({ ...catForm, unit: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2 py-1.5" />
                </div>
                <input placeholder="Approved guidance note" value={catForm.approvedGuidance} onChange={(e) => setCatForm({ ...catForm, approvedGuidance: e.target.value })} className="w-full rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-2.5 py-1.5" />
                <label className="flex items-center gap-1.5 text-[#5F5E5A]">
                  <input type="checkbox" checked={catForm.requiresPrescriptionRef} onChange={(e) => setCatForm({ ...catForm, requiresPrescriptionRef: e.target.checked })} />
                  Requires prescription reference
                </label>
                <Button type="submit" size="sm" variant="secondary">Add to Catalog</Button>
              </form>
            )}
          </Card>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-[#2C2C2A] mb-3">Distribution History ({distributions.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#D3D1C7] text-[#888780]">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Authorised Ref</th>
                  <th className="py-2">Next Follow-Up</th>
                </tr>
              </thead>
              <tbody>
                {distributions.map((d) => (
                  <tr key={d._id} className="border-b border-[#F1EFE8]">
                    <td className="py-2 pr-3 font-mono text-[#D85A30]">{d.distributionId}</td>
                    <td className="py-2 pr-3 font-medium text-[#2C2C2A]">{d.memberId?.fullName || '—'}</td>
                    <td className="py-2 pr-3">{d.medicineName}</td>
                    <td className="py-2 pr-3">{d.quantityGiven} {d.unit}</td>
                    <td className="py-2 pr-3">{formatShortDate(d.distributedDate)}</td>
                    <td className="py-2 pr-3">{d.prescribedByRef || '—'}</td>
                    <td className="py-2">{formatShortDate(d.nextFollowUpDate)}</td>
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

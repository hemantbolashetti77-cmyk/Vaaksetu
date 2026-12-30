import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, User, Home, HeartPulse, Syringe, Stethoscope, Pill, ClipboardCheck, Edit3, Download, CheckCircle2, Trash2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/services/api';
import { exportPatientHealthCardPdf, exportVaccinationCardPdf, formatShortDate } from '@/utils/exportReports';

interface MemberHistoryResponse {
  member: {
    id: string;
    memberId: string;
    fullName: string;
    dateOfBirth: string;
    calculatedAge: number;
    gender: string;
    relationshipWithHead: string;
    contactNumber: string;
    bloodGroup?: string;
    specialCareRequirement: string;
  };
  household?: {
    householdId: string;
    headOfFamily: string;
    address: string;
    village: string;
    contactNumber: string;
  };
  pregnancies: Array<{ _id: string; pregnancyId: string; registrationDate: string; expectedDeliveryDate?: string; status: string; ancCheckups: Array<{ visitDate: string; bpRecorded?: string; notes?: string }> }>;
  immunizations: Array<{ _id: string; vaccineName: string; doseNumber?: string; vaccinationDate?: string; nextDueDate?: string; status: string }>;
  healthRecords: Array<{ _id: string; reportedCondition: string; recordedDate: string; bloodPressure?: string; remarks?: string }>;
  medicineDistributions?: Array<{ _id: string; medicineName: string; quantityGiven: number; unit: string; distributedDate: string; prescribedByRef?: string }>;
  homeVisits: Array<{ _id: string; visitDate: string; visitPurpose: string; status: string; actionTaken?: string }>;
}

export function MemberHistory() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<MemberHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ fullName: '', contactNumber: '', bloodGroup: '', specialCareRequirement: 'None' });

  const loadHistory = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get<MemberHistoryResponse>(`/members/${id}/history`);
      setData(res.data);
      setEditForm({
        fullName: res.data.member.fullName,
        contactNumber: res.data.member.contactNumber || '',
        bloodGroup: res.data.member.bloodGroup || '',
        specialCareRequirement: res.data.member.specialCareRequirement || 'None',
      });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    await api.patch(`/members/${id}`, editForm);
    setEditing(false);
    setSavedMsg('Patient profile updated.');
    await loadHistory();
  };

  const handleDelete = async () => {
    if (!id || !data) return;
    if (!window.confirm(`Delete patient "${data.member.fullName}" (${data.member.memberId}) and all linked pregnancy/vaccination records?`)) {
      return;
    }
    await api.delete(`/members/${id}`);
    navigate('/members');
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="max-w-5xl mx-auto px-4 py-12 text-center text-base text-[#5F5E5A]">Loading patient profile...</div>
      </PageWrapper>
    );
  }

  if (!data) {
    return (
      <PageWrapper>
        <div className="max-w-xl mx-auto px-4 py-12 text-center text-base text-[#993C1D]">Patient not found.</div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/members">
              <Button variant="secondary" size="sm" className="gap-1.5"><ArrowLeft size={16} /> Back</Button>
            </Link>
            <div>
              <span className="text-xs font-mono text-[#D85A30]">{data.member.memberId}</span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">{data.member.fullName}</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing((v) => !v)} className="gap-1.5">
              <Edit3 size={15} /> {editing ? 'Cancel Edit' : 'Edit Profile'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleDelete()} className="gap-1.5 text-[#993C1D] border-[#F5C4B3] hover:bg-[#FAECE7]">
              <Trash2 size={15} /> Delete Patient
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                exportPatientHealthCardPdf({
                  ...data.member,
                  householdId: data.household?.householdId,
                  village: data.household?.village,
                })
              }
              className="gap-1.5"
            >
              <Download size={15} /> Health Card PDF
            </Button>
            {data.immunizations.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  exportVaccinationCardPdf(
                    { memberId: data.member.memberId, fullName: data.member.fullName, dateOfBirth: data.member.dateOfBirth, village: data.household?.village },
                    data.immunizations.map((i) => ({ vaccineName: i.vaccineName, doseNumber: i.doseNumber || 'Dose', nextDueDate: i.nextDueDate, vaccinationDate: i.vaccinationDate, status: i.status })),
                  )
                }
                className="gap-1.5"
              >
                <Syringe size={15} /> Vaccine Card PDF
              </Button>
            )}
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {savedMsg}
          </div>
        )}

        {editing && (
          <Card hoverable={false} className="p-5 border-[#D85A30]/40">
            <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Mobile Number</label>
                <input value={editForm.contactNumber} onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Blood Group</label>
                <input value={editForm.bloodGroup} onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })} placeholder="e.g. O+" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Special Care</label>
                <select value={editForm.specialCareRequirement} onChange={(e) => setEditForm({ ...editForm, specialCareRequirement: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2.5">
                  <option>None</option><option>Pregnant</option><option>Lactating</option><option>Child Under 5</option><option>Elderly Care</option><option>Chronic Condition</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary" size="sm">Save Changes</Button>
              </div>
            </form>
          </Card>
        )}

        {/* 1. Personal Info + 2. Family Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card hoverable={false} className="p-5 space-y-2 text-sm">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><User size={18} className="text-[#D85A30]" /> Personal Information</h2>
            <p><strong>Age / Gender:</strong> {data.member.calculatedAge} yrs · {data.member.gender}</p>
            <p><strong>Date of Birth:</strong> {formatShortDate(data.member.dateOfBirth)}</p>
            <p><strong>Mobile:</strong> {data.member.contactNumber || '—'}</p>
            <p><strong>Blood Group:</strong> {data.member.bloodGroup || 'Not recorded'}</p>
            <p><strong>Care Category:</strong> <Badge variant="coral">{data.member.specialCareRequirement}</Badge></p>
          </Card>

          <Card hoverable={false} className="p-5 space-y-2 text-sm">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><Home size={18} className="text-[#D85A30]" /> Family Details</h2>
            {data.household ? (
              <>
                <p><strong>Family ID:</strong> {data.household.householdId}</p>
                <p><strong>Family Head:</strong> {data.household.headOfFamily}</p>
                <p><strong>Village:</strong> {data.household.village}</p>
                <p><strong>House / Address:</strong> {data.household.address}</p>
                <p><strong>Family Mobile:</strong> {data.household.contactNumber}</p>
              </>
            ) : <p className="text-[#888780]">No family linked.</p>}
          </Card>
        </div>

        {/* 3. Pregnancy Information (if applicable) */}
        {data.pregnancies.length > 0 && (
          <Card hoverable={false} className="p-5 space-y-3 text-sm">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><HeartPulse size={18} className="text-[#D85A30]" /> Pregnancy Information</h2>
            {data.pregnancies.map((p) => (
              <div key={p._id} className="rounded-xl bg-[#F1EFE8]/70 p-3.5 flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-bold text-[#2C2C2A]">{p.pregnancyId} — Checkups: {p.ancCheckups.length}</p>
                  <p className="text-[#5F5E5A]">Registered: {formatShortDate(p.registrationDate)} · Due Date: {formatShortDate(p.expectedDeliveryDate)}</p>
                </div>
                <Badge variant={p.status === 'delivered' ? 'green' : 'amber'}>{p.status}</Badge>
              </div>
            ))}
          </Card>
        )}

        {/* 4. Vaccination History */}
        <Card hoverable={false} className="p-5 space-y-3 text-sm">
          <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><Syringe size={18} className="text-[#2D6A4F]" /> Vaccination History ({data.immunizations.length})</h2>
          {data.immunizations.length === 0 ? <p className="text-[#888780]">No vaccination entries.</p> : (
            <div className="space-y-2">
              {data.immunizations.map((v) => (
                <div key={v._id} className="flex flex-wrap justify-between items-center rounded-xl bg-[#F1EFE8]/70 p-3 gap-2">
                  <div>
                    <p className="font-semibold text-[#2C2C2A]">{v.vaccineName} ({v.doseNumber})</p>
                    <p className="text-[#5F5E5A]">{v.vaccinationDate ? `Given: ${formatShortDate(v.vaccinationDate)}` : `Due: ${formatShortDate(v.nextDueDate)}`}</p>
                  </div>
                  <Badge variant={v.status === 'completed' ? 'green' : v.status === 'upcoming' ? 'amber' : 'coral'}>{v.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 5. Health Checkups & 6. Medicine Distribution */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card hoverable={false} className="p-5 space-y-3 text-sm">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><Stethoscope size={18} className="text-[#D85A30]" /> Health Checkup History</h2>
            {data.healthRecords.length === 0 ? <p className="text-[#888780]">No health checkups recorded.</p> : (
              data.healthRecords.map((r) => (
                <div key={r._id} className="rounded-xl bg-[#F1EFE8]/70 p-3">
                  <p className="font-semibold text-[#2C2C2A]">{r.reportedCondition}</p>
                  <p className="text-[#5F5E5A]">{formatShortDate(r.recordedDate)} {r.bloodPressure ? `· BP ${r.bloodPressure}` : ''}</p>
                </div>
              ))
            )}
          </Card>

          <Card hoverable={false} className="p-5 space-y-3 text-sm">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><Pill size={18} className="text-[#D85A30]" /> Medicine Distribution Records</h2>
            {!data.medicineDistributions?.length ? <p className="text-[#888780]">No medicine handouts recorded.</p> : (
              data.medicineDistributions.map((m) => (
                <div key={m._id} className="rounded-xl bg-[#F1EFE8]/70 p-3">
                  <p className="font-semibold text-[#2C2C2A]">{m.medicineName}</p>
                  <p className="text-[#5F5E5A]">{m.quantityGiven} {m.unit} · {formatShortDate(m.distributedDate)}</p>
                </div>
              ))
            )}
          </Card>
        </div>

        {/* 7. Previous Home Visits */}
        <Card hoverable={false} className="p-5 space-y-3 text-sm">
          <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2"><ClipboardCheck size={18} className="text-[#BA7517]" /> Previous Home Visits ({data.homeVisits.length})</h2>
          {data.homeVisits.length === 0 ? <p className="text-[#888780]">No home visits recorded.</p> : (
            <div className="space-y-2">
              {data.homeVisits.map((v) => (
                <div key={v._id} className="flex flex-wrap justify-between items-center rounded-xl bg-[#F1EFE8]/70 p-3 gap-2">
                  <div>
                    <p className="font-semibold text-[#2C2C2A]">{v.visitPurpose}</p>
                    <p className="text-[#5F5E5A]">{formatShortDate(v.visitDate)} {v.actionTaken ? `· ${v.actionTaken}` : ''}</p>
                  </div>
                  <Badge variant={v.status === 'completed' ? 'green' : 'amber'}>{v.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PageWrapper>
  );
}

export default MemberHistory;

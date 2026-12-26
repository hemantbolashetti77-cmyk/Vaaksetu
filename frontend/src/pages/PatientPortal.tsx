import React, { useEffect, useState } from 'react';
import { Bell, Calendar, FileDown, HeartPulse, Pill, ShieldCheck, Syringe, AlertTriangle } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';
import { exportPatientHealthCardPdf, exportVaccinationCardPdf, formatShortDate } from '@/utils/exportReports';

interface PortalData {
  member: {
    memberId: string;
    fullName: string;
    dateOfBirth?: string;
    gender: string;
    bloodGroup?: string;
    contactNumber?: string;
    specialCareRequirement?: string;
    healthHistory?: string;
    consentGiven?: boolean;
  };
  household?: {
    householdId: string;
    village: string;
    wardNumber: string;
    assignedWorkerId?: { fullName: string; phone?: string };
  };
  householdMembers?: Array<{
    _id: string;
    memberId: string;
    fullName: string;
    gender: string;
  }>;
  pregnancies: Array<{
    pregnancyId: string;
    lmpDate?: string;
    expectedDeliveryDate?: string;
    status: string;
    gestationalAge?: { weeks: number; days: number; trimester: number | null };
    milestones?: Array<{ label: string; targetWeek: number; targetDate: string; guidance: string }>;
    riskFlags?: Array<{ ruleCode: string; title: string; severity: string }>;
    tdVaccinations?: Array<{ doseName: string; dueDate?: string; givenDate?: string; status: string }>;
    ancCheckups: Array<{ visitDate: string; bpRecorded?: string; weightKg?: number; hemoglobin?: string; nextCheckupDate?: string }>;
  }>;
  immunizations: Array<{
    _id: string;
    vaccineName: string;
    doseNumber: string;
    nextDueDate?: string;
    vaccinationDate?: string;
    status: string;
    facility?: string;
    memberId?: { fullName: string; memberId: string };
  }>;
  healthRecords: Array<{ _id: string; recordId: string; reportedCondition: string; recordedDate: string; bloodPressure?: string; remarks?: string }>;
  followUps: Array<{ _id: string; category: string; dueDate: string; status: string; notes?: string }>;
  medicines: Array<{ _id: string; medicineName: string; quantityGiven: number; unit: string; distributedDate: string; nextFollowUpDate?: string }>;
  notifications: Array<{ _id: string; title: string; message: string; dueDate?: string; isRead: boolean }>;
  consents: Array<{ _id: string; consentType: string; status: string; consentDate: string }>;
}

export function PatientPortal() {
  const { t } = useLanguage();
  const [data, setData] = useState<PortalData | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .get<PortalData>('/patient-portal/me', {
        params: selectedMemberId ? { memberId: selectedMemberId } : undefined,
      })
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.error || 'Could not load personal health profile.'))
      .finally(() => setLoading(false));
  }, [selectedMemberId]);

  if (loading) {
    return (
      <PageWrapper>
        <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-[#5F5E5A]">{t('loading')}</div>
      </PageWrapper>
    );
  }

  if (error || !data) {
    return (
      <PageWrapper>
        <div className="max-w-xl mx-auto px-4 py-12">
          <Card className="text-center space-y-3">
            <AlertTriangle className="mx-auto text-[#BA7517]" size={28} />
            <h1 className="text-lg font-semibold text-[#2C2C2A]">Health Profile Unavailable</h1>
            <p className="text-sm text-[#5F5E5A]">{error || 'No patient profile is linked to this account.'}</p>
          </Card>
        </div>
      </PageWrapper>
    );
  }

  const { member, household } = data;
  const activePregnancy = data.pregnancies.find((p) => p.status === 'active') || data.pregnancies[0];

  const handleDownloadHealthCard = () => {
    exportPatientHealthCardPdf({
      ...member,
      householdId: household?.householdId,
      village: household?.village,
      wardNumber: household?.wardNumber,
      ashaWorkerName: household?.assignedWorkerId?.fullName,
    });
  };

  const handleDownloadVaccineCard = () => {
    exportVaccinationCardPdf(
      { memberId: member.memberId, fullName: member.fullName, dateOfBirth: member.dateOfBirth, village: household?.village },
      data.immunizations,
    );
  };

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Patient / Family Portal • Read-Only</Badge>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#2C2C2A]">{member.fullName}</h1>
            <p className="text-sm text-[#5F5E5A]">
              ID: <strong className="font-mono">{member.memberId}</strong> · {household?.village || '—'} ({household?.wardNumber || '—'})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={handleDownloadHealthCard}>
              <FileDown size={15} /> {t('downloadHealthCard')}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownloadVaccineCard}>
              <Syringe size={15} /> {t('downloadVaccineCard')}
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-[#F5C4B3] bg-[#FFF5EE] px-4 py-2.5 text-xs text-[#993C1D]">
          {t('safetyBanner')}
        </div>

        {data.householdMembers && data.householdMembers.length > 1 && (
          <Card className="p-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#5F5E5A] mr-1">Family Members:</span>
            {data.householdMembers.map((hm) => {
              const active = hm.memberId === member.memberId;
              return (
                <button
                  key={hm._id}
                  type="button"
                  onClick={() => setSelectedMemberId(hm._id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-[#D85A30] text-white border-[#D85A30]'
                      : 'bg-[#F1EFE8] text-[#2C2C2A] border-[#D3D1C7] hover:border-[#D85A30]'
                  }`}
                >
                  {hm.fullName}
                </button>
              );
            })}
          </Card>
        )}

        {/* Summary Card */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <p className="text-xs text-[#888780]">Special Care</p>
            <p className="text-base font-semibold text-[#2C2C2A] mt-1">{member.specialCareRequirement || 'None'}</p>
          </Card>
          <Card>
            <p className="text-xs text-[#888780]">Blood Group</p>
            <p className="text-base font-semibold text-[#2C2C2A] mt-1">{member.bloodGroup || 'Not recorded'}</p>
          </Card>
          <Card>
            <p className="text-xs text-[#888780]">Assigned ASHA Worker</p>
            <p className="text-base font-semibold text-[#2C2C2A] mt-1">{household?.assignedWorkerId?.fullName || '—'}</p>
            <p className="text-xs text-[#888780]">{household?.assignedWorkerId?.phone || ''}</p>
          </Card>
          <Card>
            <p className="text-xs text-[#888780]">Data Consent</p>
            <p className="text-base font-semibold text-[#2D6A4F] mt-1 flex items-center gap-1.5">
              <ShieldCheck size={16} /> {member.consentGiven !== false ? 'Granted' : 'Pending'}
            </p>
          </Card>
        </div>

        {/* Pregnancy Milestones */}
        {activePregnancy && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#2C2C2A] flex items-center gap-2">
                <HeartPulse size={18} className="text-[#D85A30]" /> Pregnancy Milestones ({activePregnancy.pregnancyId})
              </h2>
              <div className="flex flex-wrap gap-2">
                {activePregnancy.gestationalAge && (
                  <Badge variant="coral">
                    Week {activePregnancy.gestationalAge.weeks} + {activePregnancy.gestationalAge.days}d · Trimester {activePregnancy.gestationalAge.trimester ?? '—'}
                  </Badge>
                )}
                <Badge variant="amber">EDD: {formatShortDate(activePregnancy.expectedDeliveryDate)}</Badge>
              </div>
            </div>

            {activePregnancy.riskFlags && activePregnancy.riskFlags.length > 0 && (
              <div className="rounded-xl border border-[#993C1D]/30 bg-[#FAECE7] p-3 text-xs text-[#993C1D] space-y-1">
                <p className="font-semibold">Predefined Rule Flags (Consult PHC Doctor):</p>
                {activePregnancy.riskFlags.map((f) => (
                  <p key={f.ruleCode}>• {f.title}</p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {(activePregnancy.milestones || []).map((ms) => (
                <div key={ms.label} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3 text-xs space-y-1">
                  <p className="font-semibold text-[#2C2C2A]">{ms.label}</p>
                  <p className="text-[#D85A30] font-medium">Week {ms.targetWeek} · {formatShortDate(ms.targetDate)}</p>
                  <p className="text-[#5F5E5A]">{ms.guidance}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Reminders & Scheduled Checkups */}
          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Bell size={17} className="text-[#D85A30]" /> Reminders &amp; Notifications
            </h2>
            {data.notifications.length === 0 ? (
              <p className="text-sm text-[#888780]">No reminders at this time.</p>
            ) : (
              <div className="space-y-2">
                {data.notifications.map((n) => (
                  <div key={n._id} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3 text-xs">
                    <p className="font-semibold text-[#2C2C2A]">{n.title}</p>
                    <p className="text-[#5F5E5A] mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Upcoming Checkups */}
          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Calendar size={17} className="text-[#BA7517]" /> Scheduled Checkups &amp; Follow-Ups
            </h2>
            {data.followUps.length === 0 ? (
              <p className="text-sm text-[#888780]">No scheduled checkups recorded.</p>
            ) : (
              <div className="space-y-2">
                {data.followUps.map((f) => (
                  <div key={f._id} className="flex items-center justify-between rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#2C2C2A]">{f.category}</p>
                      <p className="text-[#5F5E5A]">{f.notes || 'Routine follow-up'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-[#2C2C2A]">{formatShortDate(f.dueDate)}</p>
                      <Badge variant={f.status === 'completed' ? 'green' : f.status === 'overdue' ? 'coral' : 'amber'}>{f.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Household Vaccination History */}
        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
            <Syringe size={17} className="text-[#2D6A4F]" /> Family Vaccination History &amp; Upcoming Doses
          </h2>
          {data.immunizations.length === 0 ? (
            <p className="text-sm text-[#888780]">No vaccination entries recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#D3D1C7] text-[#888780]">
                    <th className="py-2 pr-3">Child</th>
                    <th className="py-2 pr-3">Vaccine</th>
                    <th className="py-2 pr-3">Dose</th>
                    <th className="py-2 pr-3">Due Date</th>
                    <th className="py-2 pr-3">Given Date</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.immunizations.map((v) => (
                    <tr key={v._id} className="border-b border-[#F1EFE8]">
                      <td className="py-2 pr-3 font-medium text-[#2C2C2A]">{v.memberId?.fullName || member.fullName}</td>
                      <td className="py-2 pr-3">{v.vaccineName}</td>
                      <td className="py-2 pr-3">{v.doseNumber}</td>
                      <td className="py-2 pr-3">{formatShortDate(v.nextDueDate)}</td>
                      <td className="py-2 pr-3">{formatShortDate(v.vaccinationDate)}</td>
                      <td className="py-2">
                        <Badge variant={v.status === 'completed' ? 'green' : v.status === 'overdue' || v.status === 'missed' ? 'coral' : 'amber'}>
                          {v.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Health Records & Medicines */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-[#2C2C2A] flex items-center gap-2">
              <Pill size={17} className="text-[#D85A30]" /> Supplements &amp; Medicines Received
            </h2>
            {data.medicines.length === 0 ? (
              <p className="text-sm text-[#888780]">No records found.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {data.medicines.map((m) => (
                  <div key={m._id} className="flex justify-between rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3">
                    <div>
                      <p className="font-semibold text-[#2C2C2A]">{m.medicineName}</p>
                      <p className="text-[#5F5E5A]">Given: {m.quantityGiven} {m.unit}</p>
                    </div>
                    <div className="text-right text-[#5F5E5A]">
                      <p>{formatShortDate(m.distributedDate)}</p>
                      {m.nextFollowUpDate && <p className="text-[#D85A30]">Next: {formatShortDate(m.nextFollowUpDate)}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-[#2C2C2A]">Personal Health Records</h2>
            {data.healthRecords.length === 0 ? (
              <p className="text-sm text-[#888780]">No general health records logged yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {data.healthRecords.map((r) => (
                  <div key={r._id} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] p-3">
                    <div className="flex justify-between">
                      <p className="font-semibold text-[#2C2C2A]">{r.reportedCondition}</p>
                      <span className="text-[#888780]">{formatShortDate(r.recordedDate)}</span>
                    </div>
                    <p className="text-[#5F5E5A] mt-0.5">{r.remarks || r.bloodPressure || 'Routine checkup logged.'}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageWrapper>
  );
}

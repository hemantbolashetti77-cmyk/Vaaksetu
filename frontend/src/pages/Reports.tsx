import React, { useEffect, useState } from 'react';
import { FileBarChart2, FileSpreadsheet, FileText } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';
import { exportToExcel, exportToPdf, formatShortDate } from '@/utils/exportReports';

interface DashboardStats {
  totalHouseholds: number;
  totalPregnantWomen: number;
  totalChildren: number;
  completedVaccinations?: number;
  overdueImmunizations: number;
  upcomingVaccinations?: number;
  upcomingAncAppointments?: number;
}

interface ReportSummary {
  households: Array<{ householdId: string; headOfFamily: string; village: string; contactNumber: string; familyMemberCount: number; status: string }>;
  pregnancies: Array<{ pregnancyId: string; expectedDeliveryDate?: string; status: string; memberId?: { fullName: string } }>;
  immunizations: Array<{ vaccineName: string; doseNumber: string; status: string; nextDueDate?: string; vaccinationDate?: string; memberId?: { fullName: string } }>;
  visits: Array<{ visitId: string; visitDate: string; visitPurpose: string; status: string; householdId?: { headOfFamily: string; village: string } }>;
}

export function Reports() {
  const { language } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<{ stats: DashboardStats }>('/dashboard'),
      api.get<ReportSummary>('/reports/summary'),
    ])
      .then(([dRes, rRes]) => {
        setStats(dRes.data.stats);
        setSummary(rRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const completedVaccines = summary?.immunizations.filter((i) => i.status === 'completed').length ?? stats?.completedVaccinations ?? 0;
  const pendingVaccines = summary?.immunizations.filter((i) => i.status !== 'completed').length ?? ((stats?.overdueImmunizations ?? 0) + (stats?.upcomingVaccinations ?? 0));
  const completedVisits = summary?.visits.filter((v) => v.status === 'completed').length ?? 0;
  const pendingVisits = summary?.visits.filter((v) => v.status !== 'completed').length ?? 0;

  const summaryRows = [
    { metric: 'Total Registered Families', value: stats?.totalHouseholds ?? 0, color: 'text-[#2C2C2A]' },
    { metric: 'Total Pregnant Women', value: stats?.totalPregnantWomen ?? 0, color: 'text-[#2C2C2A]' },
    { metric: 'Total Children', value: stats?.totalChildren ?? 0, color: 'text-[#2C2C2A]' },
    { metric: 'Completed Vaccinations', value: completedVaccines, color: 'text-[#2D6A4F]' },
    { metric: 'Pending Vaccinations', value: pendingVaccines, color: 'text-[#993C1D]' },
    { metric: 'Upcoming Pregnancy Checkups', value: stats?.upcomingAncAppointments ?? 0, color: 'text-[#BA7517]' },
    { metric: 'Completed Home Visits', value: completedVisits, color: 'text-[#2D6A4F]' },
    { metric: 'Pending Home Visits', value: pendingVisits, color: 'text-[#BA7517]' },
  ];

  const downloadSummaryPdf = () => {
    exportToPdf(
      'Vaaksetu_Health_Summary_Report',
      'Community Health Summary Report',
      'ASHA Worker Report',
      ['Item', 'Count'],
      summaryRows.map((r) => [r.metric, r.value]),
    );
  };

  const downloadSummaryExcel = () => {
    exportToExcel(
      'Vaaksetu_Health_Summary_Report',
      'Summary',
      summaryRows.map((r) => ({ Metric: r.metric, Count: r.value })),
    );
  };

  const downloadListPdf = (kind: 'families' | 'pregnancies' | 'vaccinations' | 'visits') => {
    if (!summary) return;
    if (kind === 'families') {
      exportToPdf('Vaaksetu_Families', 'Registered Families', 'Village Register', ['ID', 'Family Head', 'Village', 'Mobile', 'Members'], summary.households.map((h) => [h.householdId, h.headOfFamily, h.village, h.contactNumber, h.familyMemberCount]));
    } else if (kind === 'pregnancies') {
      exportToPdf('Vaaksetu_Pregnant_Women', 'Pregnant Women', 'Maternal Register', ['ID', 'Woman Name', 'Due Date', 'Status'], summary.pregnancies.map((p) => [p.pregnancyId, p.memberId?.fullName || '—', formatShortDate(p.expectedDeliveryDate), p.status]));
    } else if (kind === 'vaccinations') {
      exportToPdf('Vaaksetu_Vaccinations', 'Child Vaccinations', 'Immunisation Register', ['Child', 'Vaccine', 'Dose', 'Date', 'Status'], summary.immunizations.map((i) => [i.memberId?.fullName || '—', i.vaccineName, i.doseNumber, formatShortDate(i.vaccinationDate || i.nextDueDate), i.status]));
    } else {
      exportToPdf('Vaaksetu_Home_Visits', 'Home Visits', 'Visit Register', ['ID', 'Family', 'Village', 'Date', 'Purpose', 'Status'], summary.visits.map((v) => [v.visitId, v.householdId?.headOfFamily || '—', v.householdId?.village || '—', formatShortDate(v.visitDate), v.visitPurpose, v.status]));
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <FileBarChart2 size={28} className="text-[#D85A30]" />
              {language === 'kn' ? 'ವರದಿಗಳು' : 'Reports'}
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Simple summary of real database records. Download as PDF or Excel.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="lg" onClick={downloadSummaryExcel} disabled={loading} className="gap-2">
              <FileSpreadsheet size={18} className="text-[#2D6A4F]" /> Download Excel
            </Button>
            <Button variant="primary" size="lg" onClick={downloadSummaryPdf} disabled={loading} className="gap-2">
              <FileText size={18} /> Download PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryRows.map((r) => (
            <Card key={r.metric} hoverable={false} className="p-5">
              <p className="text-sm font-medium text-[#5F5E5A]">{r.metric}</p>
              <p className={`text-4xl font-bold mt-2 tabular-nums ${r.color}`}>
                {loading ? '—' : r.value}
              </p>
            </Card>
          ))}
        </div>

        <Card hoverable={false} className="p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#2C2C2A]">Download Detailed Lists (PDF)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Button variant="secondary" onClick={() => downloadListPdf('families')} className="justify-center py-3">Families List</Button>
            <Button variant="secondary" onClick={() => downloadListPdf('pregnancies')} className="justify-center py-3">Pregnant Women</Button>
            <Button variant="secondary" onClick={() => downloadListPdf('vaccinations')} className="justify-center py-3">Vaccinations List</Button>
            <Button variant="secondary" onClick={() => downloadListPdf('visits')} className="justify-center py-3">Home Visits List</Button>
          </div>
        </Card>
      </div>
    </PageWrapper>
  );
}

export default Reports;

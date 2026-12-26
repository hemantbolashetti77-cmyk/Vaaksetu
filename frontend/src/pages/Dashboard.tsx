import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Home,
  HeartPulse,
  Baby,
  ClipboardCheck,
  Users,
  FileBarChart2,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface DashboardStats {
  totalHouseholds: number;
  totalPregnantWomen: number;
  totalChildren: number;
  upcomingAncAppointments?: number;
  pendingFollowUps: number;
  overdueImmunizations: number;
  upcomingVaccinations?: number;
}

interface DashboardResponse {
  stats: DashboardStats;
  upcomingFollowUps: Array<{
    _id: string;
    category: string;
    dueDate: string;
    status: string;
    householdId?: { headOfFamily: string; village: string };
    memberId?: { fullName: string };
  }>;
}

interface TeamWorker {
  id: string;
  userCode: string;
  fullName: string;
  assignedVillages: string[];
  isActive: boolean;
  householdCount: number;
  completedVisitCount: number;
}

export function Dashboard() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [team, setTeam] = useState<TeamWorker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isSupervisor = user?.role === 'supervisor' || user?.role === 'admin';

  useEffect(() => {
    const reqs: Promise<unknown>[] = [api.get<DashboardResponse>('/dashboard')];
    if (isSupervisor) {
      reqs.push(api.get<{ users: TeamWorker[] }>('/users', { params: { role: 'asha' } }));
    }
    Promise.all(reqs)
      .then(([dashRes, teamRes]) => {
        setData((dashRes as { data: DashboardResponse }).data);
        if (teamRes) setTeam((teamRes as { data: { users: TeamWorker[] } }).data.users || []);
      })
      .catch(() => setError('Could not load dashboard numbers. Please check backend connection.'))
      .finally(() => setLoading(false));
  }, [isSupervisor]);

  const stats = data?.stats;
  const pendingVaccinations = (stats?.overdueImmunizations ?? 0) + (stats?.upcomingVaccinations ?? 0);
  const upcomingCheckups = (stats?.upcomingAncAppointments ?? 0) + (stats?.pendingFollowUps ?? 0);

  const statCards = [
    {
      label: language === 'kn' ? 'ಒಟ್ಟು ಕುಟುಂಬಗಳು' : 'Total Families',
      value: stats?.totalHouseholds ?? 0,
      color: 'text-[#2C2C2A]',
      bg: 'bg-white border-[#D3D1C7]',
      to: '/households',
    },
    {
      label: language === 'kn' ? 'ಗರ್ಭಿಣಿಯರು' : 'Pregnant Women',
      value: stats?.totalPregnantWomen ?? 0,
      color: 'text-[#2C2C2A]',
      bg: 'bg-white border-[#D3D1C7]',
      to: '/pregnancies',
    },
    {
      label: language === 'kn' ? 'ಮಕ್ಕಳು' : 'Children',
      value: stats?.totalChildren ?? 0,
      color: 'text-[#2C2C2A]',
      bg: 'bg-white border-[#D3D1C7]',
      to: '/immunizations',
    },
    {
      label: language === 'kn' ? 'ಮುಂದಿನ ತಪಾಸಣೆ' : 'Upcoming Checkups',
      value: upcomingCheckups,
      color: 'text-[#BA7517]',
      bg: 'bg-[#FAEEDA]/60 border-[#FAC775]',
      to: '/pregnancies',
    },
    {
      label: language === 'kn' ? 'ಬಾಕಿ ಲಸಿಕೆಗಳು' : 'Pending Vaccinations',
      value: pendingVaccinations,
      color: (stats?.overdueImmunizations ?? 0) > 0 ? 'text-[#993C1D]' : 'text-[#2D6A4F]',
      bg: (stats?.overdueImmunizations ?? 0) > 0 ? 'bg-[#FAECE7]/70 border-[#F5C4B3]' : 'bg-[#E8F5E9]/70 border-[#2D6A4F]/30',
      to: '/immunizations',
    },
  ];

  const mainOptions = [
    {
      icon: Home,
      title: language === 'kn' ? 'ಕುಟುಂಬ ನೋಂದಣಿ' : 'Register Family',
      desc: language === 'kn' ? 'ಹೊಸ ಕುಟುಂಬ ಮತ್ತು ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ' : 'Add family head, village, mobile & members',
      to: '/households',
      iconBg: 'bg-[#FFF5EE] text-[#D85A30]',
    },
    {
      icon: HeartPulse,
      title: language === 'kn' ? 'ಗರ್ಭಿಣಿಯರು' : 'Pregnant Women',
      desc: language === 'kn' ? 'ತಪಾಸಣೆ, IFA, ಕ್ಯಾಲ್ಸಿಯಂ, Td ಲಸಿಕೆ' : 'Register, checkups, IFA, calcium, Td & delivery',
      to: '/pregnancies',
      iconBg: 'bg-[#FAECE7] text-[#993C1D]',
    },
    {
      icon: Baby,
      title: language === 'kn' ? 'ಮಕ್ಕಳ ಲಸಿಕೆ' : 'Child Vaccination',
      desc: language === 'kn' ? 'ಜನ್ಮ ದಿನಾಂಕದಿಂದ ಲಸಿಕೆ ದಿನಾಂಕ ತಿಳಿಯಿರಿ' : 'Register child, view due dates & mark completed',
      to: '/immunizations',
      iconBg: 'bg-[#E8F5E9] text-[#2D6A4F]',
    },
    {
      icon: ClipboardCheck,
      title: language === 'kn' ? 'ಮನೆ ಭೇಟಿ' : 'Home Visits',
      desc: language === 'kn' ? 'ಇಂದಿನ ಮತ್ತು ಬಾಕಿ ಮನೆ ಭೇಟಿ ದಾಖಲಿಸಿ' : "Record visits, see today's & pending visits",
      to: '/visits',
      iconBg: 'bg-[#FAEEDA] text-[#BA7517]',
    },
    {
      icon: Users,
      title: language === 'kn' ? 'ರೋಗಿ ದಾಖಲೆ' : 'Patient Records',
      desc: language === 'kn' ? 'ಹೆಸರು ಅಥವಾ ಐಡಿಯಿಂದ ಮಾಹಿತಿ ಹುಡುಕಿ' : 'Search patient by name or ID & edit profile',
      to: '/members',
      iconBg: 'bg-[#F1EFE8] text-[#2C2C2A]',
    },
    {
      icon: FileBarChart2,
      title: language === 'kn' ? 'ವರದಿಗಳು' : 'Reports',
      desc: language === 'kn' ? 'PDF ಅಥವಾ Excel ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Simple summary & PDF / Excel download',
      to: '/reports',
      iconBg: 'bg-[#FFF5EE] text-[#D85A30]',
    },
  ];

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Simple Greeting */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">
            {language === 'kn' ? `ನಮಸ್ಕಾರ, ${user?.fullName || ''}` : `Welcome, ${user?.fullName || ''}`}
          </h1>
          <p className="text-base text-[#5F5E5A] mt-1">
            {language === 'kn' ? 'ಮಾಡಬೇಕಾದ ಕೆಲಸವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose what you want to do today.'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F5C4B3] bg-[#FAECE7] p-4 flex items-center gap-2 text-sm text-[#993C1D]">
            <AlertCircle size={18} /> {error}
          </div>
        )}

        {/* 5 Simple Dashboard Numbers */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {statCards.map((s) => (
            <Link key={s.label} to={s.to} className={`rounded-2xl border p-5 transition-colors hover:border-[#D85A30] ${s.bg}`}>
              <p className="text-sm font-medium text-[#5F5E5A]">{s.label}</p>
              <p className={`text-4xl font-bold mt-2 tabular-nums ${s.color}`}>
                {loading ? '—' : s.value}
              </p>
            </Link>
          ))}
        </div>

        {/* 6 Main Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {mainOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <Link
                key={opt.to}
                to={opt.to}
                className="group rounded-2xl border border-[#D3D1C7] bg-white p-6 hover:border-[#D85A30] hover:shadow-sm transition-all flex items-start gap-4"
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 ${opt.iconBg}`}>
                  <Icon size={28} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#2C2C2A] group-hover:text-[#D85A30] transition-colors">
                    {opt.title}
                  </h2>
                  <p className="text-sm text-[#5F5E5A] mt-1 leading-snug">{opt.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-3 text-sm text-[#5F5E5A]">
          <span className="font-medium text-[#2C2C2A]">{language === 'kn' ? 'ಬಣ್ಣದ ಅರ್ಥ:' : 'Colors:'}</span>
          <Badge variant="green">{language === 'kn' ? 'ಪೂರ್ಣಗೊಂಡಿದೆ' : 'Completed'}</Badge>
          <Badge variant="amber">{language === 'kn' ? 'ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ' : 'Upcoming'}</Badge>
          <Badge variant="coral">{language === 'kn' ? 'ಬಾಕಿ / ತುರ್ತು' : 'Overdue / Urgent'}</Badge>
          <Badge variant="gray">{language === 'kn' ? 'ನಿಷ್ಕ್ರಿಯ / ಅಗತ್ಯವಿಲ್ಲ' : 'Inactive / Not Due'}</Badge>
        </div>

        {/* Supervisor's ASHA Team Overview */}
        {isSupervisor && (
          <Card hoverable={false} className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#2C2C2A]">
                  My ASHA Team ({team.filter((w) => w.isActive).length} / {team.length} Active)
                </h2>
                <p className="text-sm text-[#5F5E5A]">All ASHA workers working in the areas under your supervision.</p>
              </div>
              <Link to="/users" className="text-sm font-semibold text-[#D85A30] hover:underline">
                Manage Team →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {team.map((w) => (
                <div key={w.id} className="rounded-xl border border-[#D3D1C7] bg-[#F1EFE8]/60 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-semibold text-[#D85A30]">{w.userCode}</span>
                    <Badge variant={w.isActive ? 'green' : 'gray'}>{w.isActive ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <p className="font-bold text-[#2C2C2A] text-sm truncate">{w.fullName}</p>
                  <p className="text-[#5F5E5A] truncate">{w.assignedVillages.join(', ') || 'No area'}</p>
                  <p className="text-[#888780]">{w.householdCount} Families · {w.completedVisitCount} Visits</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Simple Upcoming Reminders */}
        <Card hoverable={false} className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[#2C2C2A] flex items-center gap-2">
              <Calendar size={20} className="text-[#D85A30]" />
              {language === 'kn' ? 'ಮುಂದಿನ ಜ್ಞಾಪನೆಗಳು' : 'Upcoming Reminders'}
            </h2>
            <Link to="/follow-ups" className="text-sm font-medium text-[#D85A30] hover:underline">
              {language === 'kn' ? 'ಎಲ್ಲಾ ನೋಡಿ' : 'View all'}
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-[#5F5E5A]">Loading...</p>
          ) : !data?.upcomingFollowUps?.length ? (
            <p className="text-sm text-[#5F5E5A]">
              {language === 'kn' ? 'ಯಾವುದೇ ಬಾಕಿ ಜ್ಞಾಪನೆಗಳಿಲ್ಲ.' : 'No pending reminders right now.'}
            </p>
          ) : (
            <div className="space-y-3">
              {data.upcomingFollowUps.slice(0, 5).map((f) => (
                <div key={f._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8]/60 p-4">
                  <div>
                    <p className="text-base font-semibold text-[#2C2C2A]">
                      {f.memberId?.fullName || f.householdId?.headOfFamily || 'Family'} — {f.category}
                    </p>
                    <p className="text-sm text-[#5F5E5A]">{f.householdId?.village || ''}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-[#2C2C2A]">{formatShortDate(f.dueDate)}</span>
                    <Badge variant={f.status === 'overdue' ? 'coral' : 'amber'}>
                      {f.status === 'overdue' ? 'Overdue' : 'Upcoming'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PageWrapper>
  );
}

export default Dashboard;

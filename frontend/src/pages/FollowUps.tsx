import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Table as TableIcon,
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface HouseholdOption {
  _id: string;
  householdId: string;
  headOfFamily: string;
  village: string;
}

interface MemberOption {
  _id: string;
  memberId: string;
  fullName: string;
  householdId?: { _id: string };
}

interface WorkerOption {
  id: string;
  userCode: string;
  fullName: string;
}

interface FollowUpItem {
  _id: string;
  followUpId: string;
  householdId?: HouseholdOption;
  memberId?: { _id: string; memberId: string; fullName: string };
  assignedWorkerId?: { _id: string; fullName: string; userCode: string };
  category: string;
  dueDate: string;
  completedDate?: string;
  status: 'pending' | 'completed' | 'overdue' | 'cancelled';
  notes?: string;
}

const followUpCategories = [
  'Pregnancy checkup',
  'Child immunization',
  'Postnatal visit',
  'Hospital referral',
  'General health visit',
  'Other household inquiry',
];

export function FollowUps() {
  const { user } = useAuth();
  const [followUps, setFollowUps] = useState<FollowUpItem[]>([]);
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [workers, setWorkers] = useState<WorkerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [form, setForm] = useState({
    householdId: '',
    memberId: '',
    category: followUpCategories[0],
    dueDate: new Date().toISOString().slice(0, 10),
    assignedWorkerId: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [fupRes, hhRes, memRes, usrRes] = await Promise.all([
        api.get<{ followUps: FollowUpItem[] }>('/follow-ups', {
          params: {
            status: statusFilter,
            category: categoryFilter,
          },
        }),
        api.get<{ households: HouseholdOption[] }>('/households'),
        api.get<{ members: MemberOption[] }>('/members'),
        user?.role !== 'asha'
          ? api.get<{ users: WorkerOption[] }>('/users', { params: { role: 'asha' } })
          : Promise.resolve({ data: { users: [] } }),
      ]);
      setFollowUps(fupRes.data.followUps || []);
      setHouseholds(hhRes.data.households || []);
      setMembers(memRes.data.members || []);
      setWorkers(usrRes.data.users || []);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to load follow-up schedule.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [statusFilter, categoryFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.post('/follow-ups', {
        ...form,
        memberId: form.memberId || undefined,
        assignedWorkerId: form.assignedWorkerId || undefined,
      });
      setShowCreate(false);
      setForm({
        householdId: households[0]?._id || '',
        memberId: '',
        category: followUpCategories[0],
        dueDate: new Date().toISOString().slice(0, 10),
        assignedWorkerId: '',
        notes: '',
      });
      setFeedback({ type: 'success', message: 'Follow-up scheduled with automatic date status tracking.' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedback({ type: 'error', message: msg || 'Failed to schedule follow-up.' });
    }
  };

  const updateStatus = async (id: string, status: 'pending' | 'completed' | 'cancelled') => {
    try {
      await api.patch(`/follow-ups/${id}`, { status });
      setFeedback({ type: 'success', message: `Follow-up marked ${status}.` });
      await loadData();
    } catch {
      setFeedback({ type: 'error', message: 'Failed to update follow-up status.' });
    }
  };

  // Calendar grid generation
  const year = calendarMonth.getFullYear();
  const monthIdx = calendarMonth.getMonth();
  const firstDayOfWeek = new Date(year, monthIdx, 1).getDay();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const getItemsForDay = (day: number) => {
    const target = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return followUps.filter((f) => new Date(f.dueDate).toISOString().slice(0, 10) === target);
  };

  const filteredMembers = form.householdId
    ? members.filter((m) => m.householdId?._id === form.householdId)
    : members;

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Module 9 • Follow-Up Scheduler</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">Follow-Up Management</h1>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Schedule household &amp; member follow-ups in Table or Calendar view with automatic overdue detection.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-white border border-[#D3D1C7] p-1">
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                  viewMode === 'table' ? 'bg-[#D85A30] text-white' : 'text-[#5F5E5A]'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Table
              </button>
              <button
                onClick={() => setViewMode('calendar')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                  viewMode === 'calendar' ? 'bg-[#D85A30] text-white' : 'text-[#5F5E5A]'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                Calendar
              </button>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                setForm((prev) => ({ ...prev, householdId: households[0]?._id || '' }));
                setShowCreate(true);
              }}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Schedule Follow-Up
            </Button>
          </div>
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

        <Card hoverable={false} className="p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'overdue', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-[#D85A30] text-white'
                    : 'bg-[#F1EFE8] text-[#5F5E5A] hover:text-[#2C2C2A]'
                }`}
              >
                {st === 'all' ? 'All Statuses' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3 py-2 text-sm text-[#2C2C2A]"
          >
            <option value="all">All Categories</option>
            {followUpCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Card>

        {showCreate && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2C2C2A]">Create Follow-Up Activity</h2>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg text-[#5F5E5A] hover:bg-[#F1EFE8]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Household *</label>
                <select
                  required
                  value={form.householdId}
                  onChange={(e) => setForm({ ...form, householdId: e.target.value, memberId: '' })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select Household</option>
                  {households.map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.householdId} — {h.headOfFamily} ({h.village})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Family Member (optional)</label>
                <select
                  value={form.memberId}
                  onChange={(e) => setForm({ ...form, memberId: e.target.value })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                >
                  <option value="">Whole Household</option>
                  {filteredMembers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName} ({m.memberId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                >
                  {followUpCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Due Date (DD/MM/YYYY) *</label>
                <IndianDateInput
                  required
                  value={form.dueDate}
                  onChange={(val) => setForm({ ...form, dueDate: val })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              {user?.role !== 'asha' && (
                <div>
                  <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Assign ASHA Worker</label>
                  <select
                    value={form.assignedWorkerId}
                    onChange={(e) => setForm({ ...form, assignedWorkerId: e.target.value })}
                    className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Use Household Assigned Worker</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.userCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className={user?.role === 'asha' ? 'md:col-span-2' : ''}>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Purpose of follow-up visit"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Follow-Up
                </Button>
              </div>
            </form>
          </Card>
        )}

        {viewMode === 'table' ? (
          <Card hoverable={false} className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1EFE8]/80 text-[#5F5E5A] text-xs uppercase tracking-wider">
                    <th className="py-3.5 px-4 font-semibold">ID &amp; Category</th>
                    <th className="py-3.5 px-4 font-semibold">Household / Member</th>
                    <th className="py-3.5 px-4 font-semibold">Due Date</th>
                    <th className="py-3.5 px-4 font-semibold">Assigned ASHA</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-[#5F5E5A]">
                        Loading follow-up tasks...
                      </td>
                    </tr>
                  ) : followUps.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-[#5F5E5A]">
                        No follow-ups matching these filters.
                      </td>
                    </tr>
                  ) : (
                    followUps.map((f) => (
                      <tr key={f._id} className="border-t border-[#D3D1C7]/70 hover:bg-[#FFF5EE]/40">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <CalendarClock className="w-4 h-4 text-[#D85A30]" />
                            <span className="text-sm font-semibold text-[#2C2C2A]">{f.followUpId}</span>
                          </div>
                          <p className="text-xs text-[#5F5E5A] mt-0.5">{f.category}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-sm font-medium text-[#2C2C2A]">
                            {f.memberId?.fullName || f.householdId?.headOfFamily || 'Household'}
                          </p>
                          <p className="text-xs text-[#5F5E5A]">
                            {f.householdId?.householdId} • {f.householdId?.village}
                          </p>
                          {f.notes && <p className="text-xs text-[#888780] mt-0.5">{f.notes}</p>}
                        </td>
                        <td className="py-3.5 px-4 text-sm font-medium text-[#2C2C2A]">
                          {formatShortDate(f.dueDate)}
                        </td>
                        <td className="py-3.5 px-4 text-sm text-[#5F5E5A]">
                          {f.assignedWorkerId?.fullName} ({f.assignedWorkerId?.userCode})
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant={
                              f.status === 'overdue' ? 'amber' : f.status === 'completed' || f.status === 'pending' ? 'coral' : 'gray'
                            }
                          >
                            {f.status}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex gap-1.5">
                            {f.status !== 'completed' && f.status !== 'cancelled' && (
                              <>
                                <Button size="sm" variant="secondary" onClick={() => updateStatus(f._id, 'completed')}>
                                  Complete
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => updateStatus(f._id, 'cancelled')}>
                                  Cancel
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card hoverable={false} className="p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#2C2C2A]">
                {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-white border-[#D3D1C7]"
                  onClick={() => setCalendarMonth(new Date(year, monthIdx - 1, 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-white border-[#D3D1C7]"
                  onClick={() => setCalendarMonth(new Date(year, monthIdx + 1, 1))}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#5F5E5A] mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((day, idx) => {
                if (!day) {
                  return <div key={`empty-${idx}`} className="min-h-24 rounded-xl bg-[#F1EFE8]/30" />;
                }
                const items = getItemsForDay(day);
                return (
                  <div
                    key={day}
                    className="min-h-24 rounded-xl border border-[#D3D1C7]/80 bg-white p-2 flex flex-col gap-1"
                  >
                    <span className="text-xs font-bold text-[#2C2C2A]">{day}</span>
                    <div className="space-y-1 overflow-y-auto max-h-20">
                      {items.map((item) => (
                        <div
                          key={item._id}
                          className={`text-[10px] px-1.5 py-1 rounded-md font-medium truncate ${
                            item.status === 'overdue'
                              ? 'bg-[#FAEEDA] text-[#BA7517]'
                              : item.status === 'completed'
                              ? 'bg-[#F1EFE8] text-[#5F5E5A] line-through'
                              : 'bg-[#FFF5EE] text-[#D85A30]'
                          }`}
                          title={`${item.category}: ${item.memberId?.fullName || item.householdId?.headOfFamily}`}
                        >
                          {item.category}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>
    </PageWrapper>
  );
}

export default FollowUps;

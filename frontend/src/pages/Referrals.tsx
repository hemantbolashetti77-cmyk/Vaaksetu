import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Plus,
  CheckCircle2,
  AlertCircle,
  X,
  Calendar,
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

interface ReferralItem {
  _id: string;
  referralId: string;
  memberId?: { _id: string; memberId: string; fullName: string; contactNumber?: string };
  householdId?: { householdId: string; headOfFamily: string; village: string };
  assignedWorkerId?: { fullName: string; userCode: string };
  referralReason: string;
  referredFacility: string;
  referralDate: string;
  status: 'pending' | 'visited' | 'completed' | 'cancelled';
  followUpResult?: string;
  remarks?: string;
}

export function Referrals() {
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<ReferralItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    memberId: '',
    referralReason: '',
    referredFacility: '',
    referralDate: new Date().toISOString().slice(0, 10),
    followUpDueDate: '',
    remarks: '',
  });

  const [editForm, setEditForm] = useState({
    status: 'visited' as 'pending' | 'visited' | 'completed' | 'cancelled',
    followUpResult: '',
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [refRes, memRes] = await Promise.all([
        api.get<{ referrals: ReferralItem[] }>('/referrals', {
          params: { status: statusFilter },
        }),
        api.get<{ members: MemberOption[] }>('/members', { params: { active: 'true' } }),
      ]);
      setReferrals(refRes.data.referrals || []);
      setMembers(memRes.data.members || []);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to load hospital referrals.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.post('/referrals', form);
      setShowCreate(false);
      setForm({
        memberId: members[0]?._id || '',
        referralReason: '',
        referredFacility: '',
        referralDate: new Date().toISOString().slice(0, 10),
        followUpDueDate: '',
        remarks: '',
      });
      setFeedback({
        type: 'success',
        message: 'Hospital referral saved' + (form.followUpDueDate ? ' and follow-up scheduled.' : '.'),
      });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedback({ type: 'error', message: msg || 'Failed to create referral.' });
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await api.patch(`/referrals/${editing._id}`, editForm);
      setEditing(null);
      setFeedback({ type: 'success', message: 'Referral status and result updated.' });
      await loadData();
    } catch {
      setFeedback({ type: 'error', message: 'Failed to update referral.' });
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Module 8 • PHC &amp; Hospital Referrals</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">Hospital Referral Management</h1>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Create hospital/PHC referrals, track visited or completed outcomes, and schedule referral follow-ups.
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
            Create Referral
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

        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'visited', 'completed', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-[#D85A30] text-white'
                  : 'bg-white border border-[#D3D1C7] text-[#5F5E5A] hover:text-[#2C2C2A]'
              }`}
            >
              {st === 'all' ? 'All Referrals' : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>

        {showCreate && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2C2C2A]">Create Hospital / PHC Referral</h2>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg text-[#5F5E5A] hover:bg-[#F1EFE8]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Referred Hospital or PHC *</label>
                <input
                  type="text"
                  required
                  value={form.referredFacility}
                  onChange={(e) => setForm({ ...form, referredFacility: e.target.value })}
                  placeholder="e.g. Rampur PHC / District Hospital"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Referral Date (DD/MM/YYYY) *</label>
                <IndianDateInput
                  required
                  value={form.referralDate}
                  onChange={(val) => setForm({ ...form, referralDate: val })}
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Referral Reason *</label>
                <input
                  type="text"
                  required
                  value={form.referralReason}
                  onChange={(e) => setForm({ ...form, referralReason: e.target.value })}
                  placeholder="Reason for hospital / PHC checkup"
                  className="w-full rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Auto-Schedule Follow-Up Due Date (DD/MM/YYYY)</label>
                <IndianDateInput
                  value={form.followUpDueDate}
                  onChange={(val) => setForm({ ...form, followUpDueDate: val })}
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
                  Save Referral
                </Button>
              </div>
            </form>
          </Card>
        )}

        {editing && (
          <Card hoverable={false} className="p-6 bg-[#FFF5EE]/50 border-[#D85A30]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2C2C2A]">
                Update Referral {editing.referralId} — {editing.memberId?.fullName}
              </h2>
              <button onClick={() => setEditing(null)} className="p-1.5 rounded-lg text-[#5F5E5A] hover:bg-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Referral Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      status: e.target.value as 'pending' | 'visited' | 'completed' | 'cancelled',
                    })
                  }
                  className="w-full rounded-xl bg-white border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="visited">Visited</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Follow-Up Result</label>
                <input
                  type="text"
                  value={editForm.followUpResult}
                  onChange={(e) => setEditForm({ ...editForm, followUpResult: e.target.value })}
                  placeholder="Doctor visit outcome / medication started"
                  className="w-full rounded-xl bg-white border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Remarks</label>
                <input
                  type="text"
                  value={editForm.remarks}
                  onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                  className="w-full rounded-xl bg-white border border-[#D3D1C7] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-3 flex justify-end gap-2">
                <Button type="submit" variant="primary">
                  Save Status Update
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Card hoverable={false} className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F1EFE8]/80 text-[#5F5E5A] text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-semibold">Referral ID</th>
                  <th className="py-3.5 px-4 font-semibold">Member / Household</th>
                  <th className="py-3.5 px-4 font-semibold">Referred Facility</th>
                  <th className="py-3.5 px-4 font-semibold">Reason &amp; Result</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[#5F5E5A]">
                      Loading hospital referrals...
                    </td>
                  </tr>
                ) : referrals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[#5F5E5A]">
                      No referrals recorded in this status.
                    </td>
                  </tr>
                ) : (
                  referrals.map((r) => (
                    <tr key={r._id} className="border-t border-[#D3D1C7]/70 hover:bg-[#FFF5EE]/40">
                      <td className="py-3.5 px-4">
                        <span className="text-sm font-semibold text-[#2C2C2A]">{r.referralId}</span>
                        <p className="text-xs text-[#888780] flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" /> {formatShortDate(r.referralDate)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          to={r.memberId ? `/members/${r.memberId._id}` : '#'}
                          className="text-sm font-semibold text-[#2C2C2A] hover:text-[#D85A30]"
                        >
                          {r.memberId?.fullName || 'Member'}
                        </Link>
                        <p className="text-xs text-[#5F5E5A]">
                          {r.householdId?.householdId} • {r.householdId?.village}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-sm font-medium text-[#2C2C2A] flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-[#D85A30]" />
                          {r.referredFacility}
                        </p>
                        <p className="text-xs text-[#5F5E5A]">{r.assignedWorkerId?.fullName}</p>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-sm text-[#2C2C2A]">{r.referralReason}</p>
                        {r.followUpResult && (
                          <p className="text-xs text-[#5F5E5A] mt-0.5">Result: {r.followUpResult}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            r.status === 'pending'
                              ? 'amber'
                              : r.status === 'completed' || r.status === 'visited'
                              ? 'coral'
                              : 'gray'
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditing(r);
                            setEditForm({
                              status: r.status,
                              followUpResult: r.followUpResult || '',
                              remarks: r.remarks || '',
                            });
                          }}
                        >
                          Update Status
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </PageWrapper>
  );
}

export default Referrals;

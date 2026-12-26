import React, { useEffect, useState, useCallback } from 'react';
import { UserCheck, Plus, Power, MapPin, Phone, CheckCircle2, AlertCircle, Edit3, X, Trash2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';

interface AshaWorker {
  id: string;
  userCode: string;
  fullName: string;
  email: string;
  phone: string;
  assignedVillages: string[];
  isActive: boolean;
  householdCount: number;
  visitCount: number;
  completedVisitCount: number;
  pendingVisitCount?: number;
  pendingFollowUpCount?: number;
}

export function Users() {
  const { user } = useAuth();
  const [workers, setWorkers] = useState<AshaWorker[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingWorker, setEditingWorker] = useState<AshaWorker | null>(null);
  const [editArea, setEditArea] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    assignedArea: '',
    password: '',
  });

  const loadWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ users: AshaWorker[] }>('/users', { params: { role: 'asha' } });
      setWorkers(res.data.users || []);
    } catch {
      setFeedback({ type: 'err', text: 'Could not load ASHA workers.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkers();
  }, [loadWorkers]);

  const handleAddWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.post('/users', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: 'asha',
        assignedVillages: form.assignedArea,
        password: form.password,
      });
      setShowCreate(false);
      setForm({ fullName: '', email: '', phone: '', assignedArea: '', password: '' });
      setFeedback({ type: 'ok', text: 'New ASHA worker added under your area.' });
      await loadWorkers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedback({ type: 'err', text: msg || 'Could not add ASHA worker.' });
    }
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorker) return;
    try {
      await api.patch(`/users/${editingWorker.id}`, {
        assignedVillages: editArea,
        phone: editPhone,
      });
      setEditingWorker(null);
      setFeedback({ type: 'ok', text: `Updated assigned area for ${editingWorker.fullName}.` });
      await loadWorkers();
    } catch {
      setFeedback({ type: 'err', text: 'Could not update worker details.' });
    }
  };

  const toggleStatus = async (w: AshaWorker) => {
    try {
      await api.patch(`/users/${w.id}/status`, { isActive: !w.isActive });
      setFeedback({ type: 'ok', text: `${w.fullName} is now ${!w.isActive ? 'Active' : 'Inactive'}.` });
      await loadWorkers();
    } catch {
      setFeedback({ type: 'err', text: 'Could not change worker status.' });
    }
  };

  const deleteWorker = async (w: AshaWorker) => {
    const warn =
      w.householdCount > 0
        ? `Delete ${w.fullName} (${w.userCode})? Note: ${w.householdCount} family record(s) are currently assigned to her.`
        : `Delete ASHA worker ${w.fullName} (${w.userCode}) permanently?`;
    if (!window.confirm(warn)) return;
    setFeedback(null);
    try {
      await api.delete(`/users/${w.id}`);
      setFeedback({ type: 'ok', text: `Deleted ${w.fullName} (${w.userCode}).` });
      await loadWorkers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedback({ type: 'err', text: msg || 'Could not delete ASHA worker.' });
    }
  };

  const activeCount = workers.filter((w) => w.isActive).length;
  const inactiveCount = workers.length - activeCount;
  const totalHouseholds = workers.reduce((s, w) => s + (w.householdCount || 0), 0);
  const totalPending = workers.reduce((s, w) => s + (w.pendingFollowUpCount || 0) + (w.pendingVisitCount || 0), 0);

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Supervisor Area Control</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A] flex items-center gap-2.5">
              <UserCheck size={28} className="text-[#D85A30]" /> My ASHA Workers ({workers.length})
            </h1>
            <p className="text-base text-[#5F5E5A] mt-1">
              Supervisor: <strong>{user?.fullName}</strong> — Manage all ASHA workers and their assigned areas under your supervision.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setShowCreate((v) => !v)} className="gap-2">
            <Plus size={20} /> {showCreate ? 'Close Form' : 'Add ASHA Worker'}
          </Button>
        </div>

        {/* Simple Summary Numbers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card hoverable={false} className="p-4">
            <p className="text-sm text-[#5F5E5A]">Total ASHA Workers</p>
            <p className="text-3xl font-bold text-[#2C2C2A] mt-1">{workers.length}</p>
          </Card>
          <Card hoverable={false} className="p-4 bg-[#E8F5E9]/70 border-[#2D6A4F]/30">
            <p className="text-sm text-[#2D6A4F]">Active Workers</p>
            <p className="text-3xl font-bold text-[#2D6A4F] mt-1">{activeCount}</p>
          </Card>
          <Card hoverable={false} className="p-4">
            <p className="text-sm text-[#5F5E5A]">Inactive Workers</p>
            <p className="text-3xl font-bold text-[#5F5E5A] mt-1">{inactiveCount}</p>
          </Card>
          <Card hoverable={false} className="p-4 bg-[#FAEEDA]/60 border-[#FAC775]">
            <p className="text-sm text-[#854F0B]">Total Families / Pending</p>
            <p className="text-3xl font-bold text-[#854F0B] mt-1">{totalHouseholds} / {totalPending}</p>
          </Card>
        </div>

        {feedback && (
          <div className={`rounded-xl border px-4 py-3 text-base flex items-center gap-2 ${feedback.type === 'ok' ? 'bg-[#E8F5E9] border-[#2D6A4F]/30 text-[#2D6A4F]' : 'bg-[#FAECE7] border-[#993C1D]/30 text-[#993C1D]'}`}>
            {feedback.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.text}</span>
          </div>
        )}

        {showCreate && (
          <Card hoverable={false} className="p-6 border-[#D85A30]/40 space-y-4">
            <h2 className="text-xl font-bold text-[#2C2C2A]">Add ASHA Worker Under Your Control</h2>
            <form onSubmit={handleAddWorker} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1">Full Name *</label>
                <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Meera Bai" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1">Assigned Area / Ward *</label>
                <input required value={form.assignedArea} onChange={(e) => setForm({ ...form, assignedArea: e.target.value })} placeholder="e.g. Rampur - Ward 3" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1">Mobile Number</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit number" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1">Email *</label>
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="worker@vaaksetu.org" className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-base" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#2C2C2A] mb-1">Password (6+ chars) *</label>
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-base" />
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" variant="primary" size="lg" className="w-full justify-center">Save Worker</Button>
              </div>
            </form>
          </Card>
        )}

        {editingWorker && (
          <Card hoverable={false} className="p-5 bg-[#FFF5EE]/60 border-[#D85A30]">
            <form onSubmit={handleSaveArea} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-[#2C2C2A] mb-1">
                  Edit Assigned Area for {editingWorker.fullName} ({editingWorker.userCode})
                </label>
                <input required value={editArea} onChange={(e) => setEditArea(e.target.value)} className="w-full rounded-xl border border-[#D3D1C7] bg-white px-3.5 py-2 text-sm" />
              </div>
              <div className="w-44">
                <label className="block text-xs font-semibold text-[#2C2C2A] mb-1">Phone</label>
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full rounded-xl border border-[#D3D1C7] bg-white px-3.5 py-2 text-sm" />
              </div>
              <Button type="submit" variant="primary" size="sm">Update Area</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditingWorker(null)}><X size={16} /></Button>
            </form>
          </Card>
        )}

        {/* Clean Worker Cards */}
        {loading ? (
          <p className="text-base text-[#5F5E5A]">Loading ASHA team...</p>
        ) : workers.length === 0 ? (
          <Card hoverable={false} className="p-8 text-center text-base text-[#5F5E5A]">
            No ASHA workers assigned yet. Click <strong>Add ASHA Worker</strong> to assign one.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workers.map((w) => (
              <Card key={w.id} hoverable={false} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-semibold text-[#D85A30]">{w.userCode}</span>
                    <h3 className="text-lg font-bold text-[#2C2C2A]">{w.fullName}</h3>
                  </div>
                  <Badge variant={w.isActive ? 'green' : 'gray'}>
                    {w.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="text-sm text-[#5F5E5A] space-y-1">
                  <p className="flex items-center gap-1.5 font-medium text-[#2C2C2A]">
                    <MapPin size={15} className="text-[#D85A30]" />
                    Area: {w.assignedVillages.join(', ') || 'Not assigned'}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone size={14} className="text-[#888780]" /> {w.phone || '—'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[#F1EFE8] rounded-xl p-2.5 text-center text-xs">
                  <div>
                    <p className="text-[#888780]">Families</p>
                    <p className="text-base font-bold text-[#2C2C2A]">{w.householdCount}</p>
                  </div>
                  <div>
                    <p className="text-[#888780]">Visits Done</p>
                    <p className="text-base font-bold text-[#2D6A4F]">{w.completedVisitCount}</p>
                  </div>
                  <div>
                    <p className="text-[#888780]">Pending</p>
                    <p className="text-base font-bold text-[#BA7517]">{(w.pendingVisitCount || 0) + (w.pendingFollowUpCount || 0)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingWorker(w);
                      setEditArea(w.assignedVillages.join(', '));
                      setEditPhone(w.phone || '');
                    }}
                    className="gap-1.5"
                  >
                    <Edit3 size={14} /> Edit Area
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void toggleStatus(w)}
                    className="gap-1.5"
                  >
                    <Power size={14} /> {w.isActive ? 'Mark Inactive' : 'Activate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void deleteWorker(w)}
                    className="gap-1.5 text-[#993C1D] hover:bg-[#FAECE7] hover:text-[#993C1D]"
                  >
                    <Trash2 size={14} /> Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Users;

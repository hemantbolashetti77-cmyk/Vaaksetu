import React, { useEffect, useState, useCallback } from 'react';
import { Download, MapPin, ShieldCheck, ClipboardList, Plus, CheckCircle2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface VillageItem {
  _id: string;
  villageCode: string;
  name: string;
  nameKn?: string;
  block: string;
  district: string;
  phcName: string;
  wards: string[];
  population?: number;
  householdCount: number;
}

interface HealthRuleItem {
  _id: string;
  ruleCode: string;
  category: string;
  title: string;
  description: string;
  conditionField?: string;
  operator?: string;
  thresholdValue?: string;
  severity: string;
  approvedSource: string;
  isActive: boolean;
}

interface AuditLogItem {
  _id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export function AdminSettings() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'supervisor' || user?.role === 'admin';
  const [tab, setTab] = useState<'villages' | 'rules' | 'audit' | 'backup'>('villages');
  const [villages, setVillages] = useState<VillageItem[]>([]);
  const [rules, setRules] = useState<HealthRuleItem[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const [vForm, setVForm] = useState({ name: '', nameKn: '', block: '', district: '', phcName: '', wards: 'Ward 1, Ward 2', population: '' });
  const [rForm, setRForm] = useState({ category: 'pregnancy_high_risk', title: '', description: '', conditionField: '', operator: 'lt', thresholdValue: '', severity: 'warning', approvedSource: 'MoHFW / NHM Approved Guideline' });

  const loadAll = useCallback(async () => {
    const [vRes, rRes, aRes] = await Promise.all([
      api.get<{ villages: VillageItem[] }>('/villages'),
      api.get<{ rules: HealthRuleItem[] }>('/rules'),
      api.get<{ logs: AuditLogItem[] }>('/admin/audit-logs'),
    ]);
    setVillages(vRes.data.villages);
    setRules(rRes.data.rules);
    setLogs(aRes.data.logs);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/villages', vForm);
    setVForm({ name: '', nameKn: '', block: '', district: '', phcName: '', wards: 'Ward 1, Ward 2', population: '' });
    setMessage('Village added.');
    void loadAll();
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/rules', rForm);
    setRForm({ category: 'pregnancy_high_risk', title: '', description: '', conditionField: '', operator: 'lt', thresholdValue: '', severity: 'warning', approvedSource: 'MoHFW / NHM Approved Guideline' });
    setMessage('Government-approved healthcare rule added.');
    void loadAll();
  };

  const toggleRuleActive = async (rule: HealthRuleItem) => {
    await api.patch(`/rules/${rule._id}`, { isActive: !rule.isActive });
    void loadAll();
  };

  const handleDownloadBackup = async () => {
    const res = await api.get('/admin/backup');
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vaaksetu_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Database JSON backup downloaded (password hashes excluded).');
  };

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <Badge variant="coral" className="mb-2">Governance &amp; Configuration</Badge>
          <h1 className="text-2xl font-semibold text-[#2C2C2A]">Villages, Approved Health Rules, Audit Logs &amp; Backup</h1>
          <p className="text-sm text-[#5F5E5A]">Manage village coverage, government-approved rule thresholds, audit trails, and JSON backups.</p>
        </div>

        {message && (
          <div className="rounded-xl bg-[#E8F5E9] border border-[#2D6A4F]/30 px-4 py-2.5 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 size={16} /> {message}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            ['villages', 'Villages', MapPin],
            ['rules', 'Approved Health Rules', ShieldCheck],
            ['audit', 'Audit Logs', ClipboardList],
            ...(isAdmin ? [['backup', 'Data Backup', Download]] : []),
          ].map(([key, label, Icon]) => {
            const I = Icon as React.ComponentType<{ size?: number }>;
            return (
              <Button
                key={key as string}
                size="sm"
                variant={tab === key ? 'primary' : 'secondary'}
                onClick={() => setTab(key as typeof tab)}
              >
                <I size={14} /> {label as string}
              </Button>
            );
          })}
        </div>

        {tab === 'villages' && (
          <div className="space-y-4">
            {isAdmin && (
              <Card>
                <h2 className="text-sm font-semibold text-[#2C2C2A] mb-3 flex items-center gap-1.5"><Plus size={15} className="text-[#D85A30]" /> Add Village</h2>
                <form onSubmit={handleAddVillage} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <input required placeholder="Village name *" value={vForm.name} onChange={(e) => setVForm({ ...vForm, name: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="Kannada name (ಕನ್ನಡ)" value={vForm.nameKn} onChange={(e) => setVForm({ ...vForm, nameKn: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="PHC Name" value={vForm.phcName} onChange={(e) => setVForm({ ...vForm, phcName: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="Block / Taluk" value={vForm.block} onChange={(e) => setVForm({ ...vForm, block: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="District" value={vForm.district} onChange={(e) => setVForm({ ...vForm, district: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="Wards (comma-separated)" value={vForm.wards} onChange={(e) => setVForm({ ...vForm, wards: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <Button type="submit" variant="primary" size="sm">Add Village</Button>
                </form>
              </Card>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {villages.map((v) => (
                <Card key={v._id} className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-base font-semibold text-[#2C2C2A]">{v.name} {v.nameKn ? `(${v.nameKn})` : ''}</h3>
                      <p className="font-mono text-[#D85A30]">{v.villageCode}</p>
                    </div>
                    <Badge variant="green">{v.householdCount} HH</Badge>
                  </div>
                  <p className="text-[#5F5E5A]">{v.phcName} · {v.block}, {v.district}</p>
                  <p className="text-[#888780]">Wards: {v.wards.join(', ') || '—'}</p>
                </Card>
              ))}
            </div>
          </div>
        )}

        {tab === 'rules' && (
          <div className="space-y-4">
            {isAdmin && (
              <Card>
                <h2 className="text-sm font-semibold text-[#2C2C2A] mb-3">Configure Approved Healthcare Rule (Admin Only)</h2>
                <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <select value={rForm.category} onChange={(e) => setRForm({ ...rForm, category: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                    <option value="pregnancy_high_risk">Pregnancy High-Risk Flag</option>
                    <option value="urgent_warning_sign">Urgent Warning Sign</option>
                    <option value="nutrition_guidance">Nutrition Guidance</option>
                    <option value="anc_protocol">ANC Protocol</option>
                    <option value="postnatal_protocol">Postnatal Protocol</option>
                  </select>
                  <input required placeholder="Rule title *" value={rForm.title} onChange={(e) => setRForm({ ...rForm, title: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <select value={rForm.severity} onChange={(e) => setRForm({ ...rForm, severity: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2">
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="urgent_referral">Urgent Referral</option>
                  </select>
                  <input required placeholder="Approved guideline description *" value={rForm.description} onChange={(e) => setRForm({ ...rForm, description: e.target.value })} className="sm:col-span-2 rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <input placeholder="Approved source" value={rForm.approvedSource} onChange={(e) => setRForm({ ...rForm, approvedSource: e.target.value })} className="rounded-lg border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2" />
                  <Button type="submit" variant="primary" size="sm">Add Rule</Button>
                </form>
              </Card>
            )}
            <div className="space-y-3">
              {rules.map((r) => (
                <Card key={r._id} className="flex flex-wrap justify-between gap-3 text-xs">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[#D85A30]">{r.ruleCode}</span>
                      <span className="font-semibold text-[#2C2C2A] text-sm">{r.title}</span>
                      <Badge variant={r.severity === 'urgent_referral' ? 'coral' : r.severity === 'warning' ? 'amber' : 'green'}>{r.severity}</Badge>
                      <Badge variant={r.isActive ? 'green' : 'gray'}>{r.isActive ? 'Active' : 'Disabled'}</Badge>
                    </div>
                    <p className="text-[#5F5E5A]">{r.description}</p>
                    <p className="text-[#888780]">Source: {r.approvedSource}</p>
                  </div>
                  {isAdmin && (
                    <Button variant="secondary" size="sm" onClick={() => void toggleRuleActive(r)}>
                      {r.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <Card>
            <h2 className="text-base font-semibold text-[#2C2C2A] mb-3">System Audit Logs ({logs.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#D3D1C7] text-[#888780]">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Entity</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l._id} className="border-b border-[#F1EFE8]">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatShortDate(l.createdAt)}</td>
                      <td className="py-2 pr-3 font-medium text-[#2C2C2A]">{l.actorName} ({l.actorRole})</td>
                      <td className="py-2 pr-3 font-mono text-[#D85A30]">{l.action}</td>
                      <td className="py-2 pr-3">{l.entityType} {l.entityId}</td>
                      <td className="py-2 text-[#5F5E5A]">{l.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === 'backup' && isAdmin && (
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-[#2C2C2A]">Export Full Database Backup (JSON)</h2>
            <p className="text-sm text-[#5F5E5A]">
              Downloads a complete snapshot of households, patients, pregnancies, vaccinations, medicines, postnatal care, complaints, growth records, home visits, referrals, rules, consents, and audit logs. User password hashes are automatically excluded for security.
            </p>
            <Button variant="primary" onClick={() => void handleDownloadBackup()}>
              <Download size={16} /> Download Vaaksetu Backup (.json)
            </Button>
          </Card>
        )}
      </div>
    </PageWrapper>
  );
}

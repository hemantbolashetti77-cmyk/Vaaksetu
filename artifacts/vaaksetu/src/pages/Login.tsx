import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, UserPlus, LogIn, Sparkles, MapPin, Phone, Mail, BadgeCheck, AlertCircle, Building2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { SUPPORTED_LANGUAGES } from '@/utils/speech';

/**
 * Admin Portal page (/login):
 * Allows clinic administrators to sign in, register a new admin account in MongoDB,
 * or sign in with the seeded demo account (ADM-1024 / PIN 1234).
 */
export function Login() {
  const navigate = useNavigate();
  const { admin, login, register, loginDemoAdmin, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('ADM-1024');
  const [pin, setPin] = useState('1234');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [adminId, setAdminId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en-IN');
  const [regPin, setRegPin] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await login(identifier, pin);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Authentication failed');
      return;
    }
    navigate('/voice');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !adminId.trim() || !email.trim() || regPin.trim().length < 4) {
      setError('Please fill all required fields and choose at least a 4-character password/PIN.');
      return;
    }
    setSubmitting(true);
    const res = await register({
      fullName,
      adminId,
      email,
      phone: phone || 'N/A',
      department: department || 'Clinical Operations',
      location: location || 'Central Health Hub',
      preferredLanguage,
      pin: regPin,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Registration failed');
      return;
    }
    navigate('/voice');
  };

  const handleDemoLogin = async () => {
    setSubmitting(true);
    await loginDemoAdmin();
    setSubmitting(false);
    navigate('/voice');
  };

  return (
    <PageWrapper>
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="text-center mb-8">
            <Badge variant="coral" className="mb-3">Admin Portal</Badge>
            <h1 className="text-3xl font-semibold text-[#2C2C2A]">
              {admin ? 'Administrator Profile' : 'Admin Sign In'}
            </h1>
            <p className="text-sm text-[#5F5E5A] mt-2">
              Sign in with your administrator credentials to manage voice consultations, clinical triage sessions, and patient records.
            </p>
          </div>

          {admin ? (
            <Card className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF5EE] border border-[#F5C4B3] flex items-center justify-center text-[#D85A30]">
                    <BadgeCheck size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#2C2C2A]">{admin.fullName}</h2>
                    <p className="text-xs font-mono text-[#D85A30]">{admin.adminId}</p>
                  </div>
                </div>
                <Badge variant="coral">Authenticated</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F1EFE8] rounded-xl p-4 text-sm">
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <Building2 size={15} className="text-[#D85A30]" />
                  <span>Dept: <strong className="text-[#2C2C2A]">{admin.department}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <MapPin size={15} className="text-[#D85A30]" />
                  <span>Center: <strong className="text-[#2C2C2A]">{admin.location}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <Mail size={15} className="text-[#D85A30]" />
                  <span className="truncate"><strong className="text-[#2C2C2A]">{admin.email}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <Phone size={15} className="text-[#D85A30]" />
                  <span>Phone: <strong className="text-[#2C2C2A]">{admin.phone}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant="primary" className="flex-1" onClick={() => navigate('/voice')}>
                  Start Voice Consultation
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => navigate('/history')}>
                  Manage Patient Records
                </Button>
                <Button variant="ghost" onClick={logout}>
                  Sign Out
                </Button>
              </div>
            </Card>
          ) : (
            <Card>
              <div className="flex gap-1 bg-[#F1EFE8] p-1 rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                    mode === 'login' ? 'bg-white text-[#2C2C2A] shadow-sm' : 'text-[#5F5E5A]'
                  }`}
                >
                  <LogIn size={15} />
                  Admin Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                    mode === 'register' ? 'bg-white text-[#2C2C2A] shadow-sm' : 'text-[#5F5E5A]'
                  }`}
                >
                  <UserPlus size={15} />
                  Register Admin
                </button>
              </div>

              {error && (
                <div className="mb-4 border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-3 flex items-start gap-2 text-sm text-[#993C1D]">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5F5E5A] mb-1.5">
                      Admin ID, Email, or Mobile Number
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. ADM-1024 or admin@vaaksetu.health"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5F5E5A] mb-1.5">
                      Password / PIN
                    </label>
                    <input
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Enter password or PIN (demo: 1234)"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3.5 py-2.5 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" className="w-full justify-center">
                    <ShieldCheck size={16} />
                    Sign In to Admin Portal
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Full Name *</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Dr. Ananya Verma"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Admin ID *</label>
                      <input
                        type="text"
                        value={adminId}
                        onChange={(e) => setAdminId(e.target.value)}
                        placeholder="e.g. ADM-2048"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Work Email *</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@hospital.org"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Mobile Number</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Department</label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. General Medicine"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Facility / Center</label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. City Health Center"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Default Language</label>
                      <select
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value)}
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      >
                        {SUPPORTED_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>{l.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5F5E5A] mb-1">Password / PIN *</label>
                      <input
                        type="password"
                        value={regPin}
                        onChange={(e) => setRegPin(e.target.value)}
                        placeholder="Minimum 4 characters"
                        className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-3 py-2 text-sm text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="primary" className="w-full justify-center">
                    <UserPlus size={16} />
                    Create Admin Account
                  </Button>
                </form>
              )}

              <div className="mt-5 pt-5 border-t border-[#D3D1C7]">
                <Button type="button" variant="secondary" className="w-full justify-center" onClick={handleDemoLogin}>
                  <Sparkles size={15} />
                  Quick Demo Login (Dr. Sunita Sharma · ADM-1024)
                </Button>
              </div>
            </Card>
          )}
        </motion.div>
      </div>
    </PageWrapper>
  );
}

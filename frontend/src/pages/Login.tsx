import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogIn, AlertCircle, Lock, BadgeCheck, Mail, Phone } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, loginWithPhone, logout } = useAuth();
  const { t, language } = useLanguage();
  const routeState = (location.state as { from?: string; authRequired?: boolean } | null) ?? null;

  const [mode, setMode] = useState<'staff' | 'patient'>('staff');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resolveRedirect = (role?: string) => {
    if (role === 'patient') return '/my-health';
    return routeState?.from || '/dashboard';
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter your User Code / Email and Password to sign in.');
      return;
    }
    setSubmitting(true);
    const res = await login(identifier.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Authentication failed');
      return;
    }
    const stored = JSON.parse(sessionStorage.getItem('asha_ht_user') || '{}') as { role?: string };
    navigate(resolveRedirect(stored.role), { replace: true });
  };

  const handlePatientPhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = patientPhone.replace(/\D/g, '');
    if (digits.length < 8) {
      setError('Please enter your registered 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    const res = await loginWithPhone(patientPhone.trim());
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not sign in with this phone number.');
      return;
    }
    navigate('/my-health', { replace: true });
  };

  return (
    <PageWrapper>
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="text-center mb-8">
            <Badge variant="coral" className="mb-3">{t('brandName')} Portal</Badge>
            <h1 className="text-3xl font-semibold text-[#2C2C2A]">
              {user ? 'Signed-In Account' : 'Sign In Required'}
            </h1>
            <p className="text-sm text-[#5F5E5A] mt-2">
              Please enter your User Code / Email and Password to access Vaaksetu.
            </p>
          </div>

          {user ? (
            <Card className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF5EE] border border-[#F5C4B3] flex items-center justify-center text-[#D85A30]">
                    <BadgeCheck size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#2C2C2A]">{user.fullName}</h2>
                    <p className="text-xs font-mono text-[#D85A30]">{user.userCode}</p>
                  </div>
                </div>
                <Badge variant="coral">{user.role.toUpperCase()}</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F1EFE8] rounded-xl p-4 text-sm">
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <Mail size={15} className="text-[#D85A30]" />
                  <span className="truncate"><strong className="text-[#2C2C2A]">{user.email}</strong></span>
                </div>
                <div className="flex items-center gap-2 text-[#5F5E5A]">
                  <Phone size={15} className="text-[#D85A30]" />
                  <span>Phone: <strong className="text-[#2C2C2A]">{user.phone || '—'}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant="primary" className="flex-1" onClick={() => navigate(user.role === 'patient' ? '/my-health' : '/dashboard')}>
                  {user.role === 'patient' ? t('openMyHealth') : t('openDashboard')}
                </Button>
                <Button variant="ghost" onClick={logout}>{t('signOut')}</Button>
              </div>
            </Card>
          ) : (
            <Card>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F1EFE8] border border-[#D3D1C7] mb-5">
                <button
                  type="button"
                  onClick={() => { setMode('staff'); setError(null); }}
                  className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition cursor-pointer ${
                    mode === 'staff'
                      ? 'bg-white text-[#D85A30] shadow-xs'
                      : 'text-[#5F5E5A] hover:text-[#2C2C2A]'
                  }`}
                >
                  {language === 'kn' ? 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್' : 'ASHA / Supervisor'}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('patient'); setError(null); }}
                  className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition cursor-pointer ${
                    mode === 'patient'
                      ? 'bg-white text-[#D85A30] shadow-xs'
                      : 'text-[#5F5E5A] hover:text-[#2C2C2A]'
                  }`}
                >
                  {language === 'kn' ? 'ರೋಗಿ / ಕುಟುಂಬ (ಫೋನ್)' : 'Patient / Family (Phone)'}
                </button>
              </div>

              {routeState?.authRequired && (
                <div className="mb-4 border-l-4 border-[#BA7517] bg-[#FAEEDA] rounded-xl p-3 flex items-start gap-2 text-sm text-[#854F0B]">
                  <Lock size={16} className="mt-0.5 flex-shrink-0" />
                  <span>Sign in is compulsory to access Vaaksetu.</span>
                </div>
              )}

              {error && (
                <div className="mb-4 border-l-4 border-[#993C1D] bg-[#FAECE7] rounded-xl p-3 flex items-start gap-2 text-sm text-[#993C1D]">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {mode === 'staff' ? (
                <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2A] mb-1.5">User Code or Email *</label>
                    <input
                      type="text"
                      autoComplete="off"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Enter your User Code or Email"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2A] mb-1.5">Password *</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full justify-center text-base">
                    <LogIn size={18} />
                    {submitting ? 'Signing In...' : t('signIn')}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handlePatientPhoneLogin} autoComplete="off" className="space-y-4">
                  <div className="rounded-xl bg-[#E8F5E9]/70 border border-[#2D6A4F]/30 p-3 text-xs text-[#2D6A4F]">
                    {language === 'kn'
                      ? 'ರೋಗಿಗಳಿಗೆ ಪ್ರತ್ಯೇಕ ಐಡಿ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಅಗತ್ಯವಿಲ್ಲ. ಆಶಾ ಕಾರ್ಯಕರ್ತೆ ದಾಖಲಿಸಿದ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.'
                      : 'No separate User ID or password is needed for patients. Enter the mobile number registered with your ASHA worker to view your family health records.'}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2A] mb-1.5">
                      {language === 'kn' ? 'ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ *' : 'Registered Mobile Number *'}
                    </label>
                    <input
                      type="tel"
                      autoComplete="off"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="e.g. 9811112234"
                      className="w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base text-[#2C2C2A] focus:outline-none focus:border-[#D85A30]"
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full justify-center text-base">
                    <Phone size={18} />
                    {submitting ? 'Checking Number...' : (language === 'kn' ? 'ನನ್ನ ಆರೋಗ್ಯ ದಾಖಲೆ ನೋಡಿ' : 'View My Health Records')}
                  </Button>
                </form>
              )}

              <p className="mt-5 text-xs text-[#888780] text-center">
                {t('safetyBanner')}
              </p>
            </Card>
          )}
        </motion.div>
      </div>
    </PageWrapper>
  );
}

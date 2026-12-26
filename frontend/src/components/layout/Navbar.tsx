import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogIn, LogOut, Bell, Languages, WifiOff, RefreshCw, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useOffline } from '@/context/OfflineContext';
import api from '@/services/api';

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { isOnline, queue, syncing, syncNow, lastSyncMessage } = useOffline();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user || !isOnline) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    api
      .get<{ unreadCount: number }>('/notifications')
      .then((res) => {
        if (active) setUnreadCount(res.data?.unreadCount ?? 0);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, isOnline, location.pathname]);

  const isPatient = user?.role === 'patient';
  const isAdmin = user?.role === 'admin' || user?.role === 'supervisor';

  const navLinks = isPatient
    ? [
        { label: language === 'kn' ? 'ನನ್ನ ಆರೋಗ್ಯ' : 'My Health', to: '/my-health' },
        { label: language === 'kn' ? 'ಸೂಚನೆಗಳು' : 'Reminders', to: '/notifications' },
      ]
    : user
      ? [
          { label: language === 'kn' ? 'ಮುಖಪುಟ' : 'Dashboard', to: '/dashboard' },
          { label: language === 'kn' ? 'ಕುಟುಂಬ ನೋಂದಣಿ' : 'Register Family', to: '/households' },
          { label: language === 'kn' ? 'ಗರ್ಭಿಣಿಯರು' : 'Pregnant Women', to: '/pregnancies' },
          { label: language === 'kn' ? 'ಮಕ್ಕಳ ಲಸಿಕೆ' : 'Child Vaccination', to: '/immunizations' },
          { label: language === 'kn' ? 'ಮನೆ ಭೇಟಿ' : 'Home Visits', to: '/visits' },
          { label: language === 'kn' ? 'ರೋಗಿ ದಾಖಲೆ' : 'Patient Records', to: '/members' },
          { label: language === 'kn' ? 'ವರದಿಗಳು' : 'Reports', to: '/reports' },
          ...(isAdmin ? [{ label: language === 'kn' ? 'ಆಶಾ ತಂಡ' : 'ASHA Team', to: '/users' }] : []),
        ]
      : [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-[#D3D1C7]">
      {(!isOnline || queue.length > 0 || lastSyncMessage) && (
        <div
          className={`px-4 py-1.5 text-xs flex items-center justify-center gap-3 font-medium ${
            !isOnline ? 'bg-[#FAEEDA] text-[#854F0B]' : queue.length > 0 ? 'bg-[#FAECE7] text-[#993C1D]' : 'bg-[#E8F5E9] text-[#2D6A4F]'
          }`}
        >
          {!isOnline && (
            <span className="inline-flex items-center gap-1">
              <WifiOff size={13} /> Offline — {queue.length} saved locally
            </span>
          )}
          {isOnline && queue.length > 0 && (
            <>
              <span>{queue.length} record(s) waiting to save</span>
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={syncing}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#D85A30] text-white"
              >
                <RefreshCw size={11} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing...' : 'Sync Now'}
              </button>
            </>
          )}
          {isOnline && queue.length === 0 && lastSyncMessage && <span>{lastSyncMessage}</span>}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <Link to={user ? (isPatient ? '/my-health' : '/dashboard') : '/'} className="flex items-center gap-2.5 flex-shrink-0">
            <span className="w-9 h-9 rounded-xl bg-[#D85A30] text-white font-bold text-xl flex items-center justify-center">
              V
            </span>
            <span className="text-xl font-bold text-[#2C2C2A] whitespace-nowrap">{t('brandName')}</span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#FFF5EE] text-[#D85A30] font-semibold'
                      : 'text-[#5F5E5A] hover:text-[#2C2C2A] hover:bg-[#F1EFE8]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] text-sm font-medium text-[#2C2C2A] hover:border-[#D85A30]"
              title="Switch English / ಕನ್ನಡ"
            >
              <Languages size={15} className="text-[#D85A30]" />
              {language === 'en' ? 'ಕನ್ನಡ' : 'English'}
            </button>

            {user ? (
              <>
                {!isPatient && (
                  <Link
                    to="/notifications"
                    className="relative p-2.5 rounded-xl border border-[#D3D1C7] bg-white text-[#5F5E5A] hover:text-[#D85A30]"
                    title="Reminders"
                  >
                    <Bell size={17} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#993C1D] text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin-settings"
                    className="p-2.5 rounded-xl border border-[#D3D1C7] bg-white text-[#5F5E5A] hover:text-[#D85A30]"
                    title="Admin Settings"
                  >
                    <Settings size={17} />
                  </Link>
                )}
                <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 text-sm">
                  <LogOut size={16} />
                  {t('signOut')}
                </Button>
              </>
            ) : (
              <Link to="/login">
                <Button variant="primary" size="sm" className="gap-1.5">
                  <LogIn size={16} />
                  {t('signIn')}
                </Button>
              </Link>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] text-xs font-semibold text-[#2C2C2A]"
            >
              {language === 'en' ? 'ಕನ್ನಡ' : 'EN'}
            </button>
            <button
              className="p-2 rounded-xl text-[#2C2C2A] hover:bg-[#F1EFE8]"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-[#D3D1C7] bg-white px-4 py-3 space-y-1.5">
          {navLinks.map((link) => {
            const isActive = location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`block px-4 py-3 rounded-xl text-base font-medium ${
                  isActive ? 'bg-[#FFF5EE] text-[#D85A30]' : 'text-[#2C2C2A] hover:bg-[#F1EFE8]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {user && !isPatient && (
            <Link to="/notifications" className="block px-4 py-3 rounded-xl text-base font-medium text-[#2C2C2A] hover:bg-[#F1EFE8]">
              Reminders ({unreadCount})
            </Link>
          )}
          {user && isAdmin && (
            <Link to="/admin-settings" className="block px-4 py-3 rounded-xl text-base font-medium text-[#2C2C2A] hover:bg-[#F1EFE8]">
              Admin Settings
            </Link>
          )}
          <div className="pt-2">
            {user ? (
              <Button variant="secondary" className="w-full justify-center py-3 text-base" onClick={handleLogout}>
                <LogOut size={18} /> {t('signOut')}
              </Button>
            ) : (
              <Link to="/login" className="block">
                <Button variant="primary" className="w-full justify-center py-3 text-base">
                  <LogIn size={18} /> {t('signIn')}
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

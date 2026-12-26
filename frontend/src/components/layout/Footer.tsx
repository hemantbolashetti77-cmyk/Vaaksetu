import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="bg-[#2C2C2A] text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-lg bg-[#D85A30] text-white font-bold flex items-center justify-center">
                V
              </span>
              <span className="text-lg font-semibold">{t('brandName')}</span>
            </div>
            <p className="text-sm text-[#888780] leading-relaxed">
              {t('brandTagline')} — Designed for ASHA workers, supervisors, administrators, and families across India.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[#888780]">Modules</h3>
            <ul className="space-y-2">
              {[
                [t('navDashboard'), '/dashboard'],
                [t('navHouseholds'), '/households'],
                [t('navPregnancies'), '/pregnancies'],
                [t('navImmunizations'), '/immunizations'],
                [t('navPostnatal'), '/postnatal'],
                [t('navReports'), '/reports'],
              ].map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="text-sm text-[#B4B2A9] hover:text-white transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[#888780]">Safety &amp; Non-AI Policy</h3>
            <p className="text-xs text-[#888780] leading-relaxed">
              {t('safetyBanner')}
            </p>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-[#444441] text-xs text-[#888780] text-center">
          &copy; {new Date().getFullYear()} Vaaksetu — Community Healthcare Management System.
        </div>
      </div>
    </footer>
  );
}

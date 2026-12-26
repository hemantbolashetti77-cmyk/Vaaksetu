import React, { createContext, useContext, useState, useCallback } from 'react';

export type Language = 'en' | 'kn';

const translations: Record<Language, Record<string, string>> = {
  en: {
    brandName: 'Vaaksetu',
    brandTagline: 'Community Healthcare Management System',
    safetyBanner: 'All records are entered manually by authorised workers. Please consult a qualified doctor for medical advice.',
    navHome: 'Home',
    navDashboard: 'Dashboard',
    navHouseholds: 'Households',
    navMembers: 'Members',
    navVisits: 'Visits',
    navFollowUps: 'Follow-Ups',
    navReports: 'Reports',
    navWorkers: 'Workers',
    navCareHealth: 'Care & Health',
    navMyHealth: 'My Health Card',
    navPregnancies: 'Pregnancy Tracking',
    navImmunizations: 'Child Immunization',
    navPostnatal: 'Postnatal Care',
    navGrowth: 'Growth & Nutrition',
    navMedicines: 'Medicine Distribution',
    navComplaints: 'Health Complaints',
    navHealthRecords: 'General Health Records',
    navReferrals: 'Hospital Referrals',
    navAdminSettings: 'Villages & Rules',
    navNotifications: 'Notifications',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    recordVisit: 'Record Visit',
    offlineMode: 'Offline Mode',
    onlineMode: 'Online',
    pendingSync: 'Pending Sync',
    syncNow: 'Sync Now',
    syncing: 'Syncing...',
    roleAdmin: 'Admin',
    roleSupervisor: 'Supervisor',
    roleAsha: 'ASHA Worker',
    rolePatient: 'Patient / Family',
    heroBadge: 'Simple • Reliable • Community Health',
    heroTitle1: 'Care. Record.',
    heroTitle2: 'Follow Through.',
    heroDesc: 'Vaaksetu helps ASHA workers, supervisors, and families manage households, maternal & child health, vaccinations, medicines, referrals, and home visits in one simple place.',
    openDashboard: 'Open Dashboard',
    openMyHealth: 'View My Health Card',
    portalLogin: 'Sign In to Portal',
    downloadHealthCard: 'Download Health Card (PDF)',
    downloadVaccineCard: 'Download Vaccination Card (PDF)',
    search: 'Search...',
    save: 'Save',
    cancel: 'Cancel',
    status: 'Status',
    actions: 'Actions',
    village: 'Village',
    household: 'Household',
    loading: 'Loading...',
    noRecords: 'No records found.',
  },
  kn: {
    brandName: 'ವಾಕ್‌ಸೇತು',
    brandTagline: 'ಸಮುದಾಯ ಆರೋಗ್ಯ ನಿರ್ವಹಣಾ ವ್ಯವಸ್ಥೆ',
    safetyBanner: 'ಎಲ್ಲಾ ದಾಖಲೆಗಳನ್ನು ಅಧಿಕೃತ ಕಾರ್ಯಕರ್ತರು ಕೈಯಾರೆ ನಮೂದಿಸುತ್ತಾರೆ. ವೈದ್ಯಕೀಯ ಸಲಹೆಗಾಗಿ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.',
    navHome: 'ಮುಖಪುಟ',
    navDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    navHouseholds: 'ಕುಟುಂಬಗಳು',
    navMembers: 'ಸದಸ್ಯರು',
    navVisits: 'ಭೇಟಿಗಳು',
    navFollowUps: 'ಫಾಲೋ-ಅಪ್‌ಗಳು',
    navReports: 'ವರದಿಗಳು',
    navWorkers: 'ಕಾರ್ಯಕರ್ತರು',
    navCareHealth: 'ಆರೋಗ್ಯ ಸೇವೆಗಳು',
    navMyHealth: 'ನನ್ನ ಆರೋಗ್ಯ ಕಾರ್ಡ್',
    navPregnancies: 'ಗರ್ಭಾವಸ್ಥೆ ಟ್ರ್ಯಾಕಿಂಗ್',
    navImmunizations: 'ಮಕ್ಕಳ ಲಸಿಕೆ',
    navPostnatal: 'ಪ್ರಸವೋತ್ತರ ಆರೈಕೆ',
    navGrowth: 'ಬೆಳವಣಿಗೆ ಮತ್ತು ಪೋಷಣೆ',
    navMedicines: 'ಔಷಧಿ ವಿತರಣೆ',
    navComplaints: 'ಆರೋಗ್ಯ ದೂರುಗಳು',
    navHealthRecords: 'ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ದಾಖಲೆ',
    navReferrals: 'ಆಸ್ಪತ್ರೆ ರೆಫರಲ್',
    navAdminSettings: 'ಗ್ರಾಮ ಮತ್ತು ನಿಯಮಗಳು',
    navNotifications: 'ಸೂಚನೆಗಳು',
    signIn: 'ಲಾಗಿನ್',
    signOut: 'ಲಾಗ್ ಔಟ್',
    recordVisit: 'ಭೇಟಿ ದಾಖಲಿಸಿ',
    offlineMode: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್',
    onlineMode: 'ಆನ್‌ಲೈನ್',
    pendingSync: 'ಸಿಂಕ್ ಬಾಕಿ',
    syncNow: 'ಈಗ ಸಿಂಕ್ ಮಾಡಿ',
    syncing: 'ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
    roleAdmin: 'ಆಡಳಿತಾಧಿಕಾರಿ',
    roleSupervisor: 'ಮೇಲ್ವಿಚಾರಕರು',
    roleAsha: 'ಆಶಾ ಕಾರ್ಯಕರ್ತೆ',
    rolePatient: 'ರೋಗಿ / ಕುಟುಂಬ',
    heroBadge: 'ಸರಳ • ವಿಶ್ವಾಸಾರ್ಹ • ಸಮುದಾಯ ಆರೋಗ್ಯ',
    heroTitle1: 'ಆರೈಕೆ. ದಾಖಲೆ.',
    heroTitle2: 'ನಿರಂತರ ಗಮನ.',
    heroDesc: 'ವಾಕ್‌ಸೇತು ಆಶಾ ಕಾರ್ಯಕರ್ತರು, ಮೇಲ್ವಿಚಾರಕರು ಮತ್ತು ಕುಟುಂಬಗಳಿಗೆ ಮನೆ ಭೇಟಿಗಳು, ಗರ್ಭಿಣಿಯರು, ಶಿಶುಗಳು, ಲಸಿಕೆಗಳು, ಔಷಧಿ ವಿತರಣೆ ಮತ್ತು ರೆಫರಲ್‌ಗಳನ್ನು ಒಂದೇ ಸರಳ ಜಾಗದಲ್ಲಿ ನಿರ್ವಹಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
    openDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ',
    openMyHealth: 'ನನ್ನ ಆರೋಗ್ಯ ಕಾರ್ಡ್ ನೋಡಿ',
    portalLogin: 'ಪೋರ್ಟಲ್‌ಗೆ ಲಾಗಿನ್ ಆಗಿ',
    downloadHealthCard: 'ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಡೌನ್‌ಲೋಡ್ (PDF)',
    downloadVaccineCard: 'ಲಸಿಕೆ ಕಾರ್ಡ್ ಡೌನ್‌ಲೋಡ್ (PDF)',
    search: 'ಹುಡುಕಿ...',
    save: 'ಉಳಿಸಿ',
    cancel: 'ರದ್ದುಮಾಡಿ',
    status: 'ಸ್ಥಿತಿ',
    actions: 'ಕ್ರಿಯೆಗಳು',
    village: 'ಗ್ರಾಮ',
    household: 'ಕುಟುಂಬ',
    loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    noRecords: 'ಯಾವುದೇ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
}

const LANG_KEY = 'vaaksetu_lang';
const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'kn' ? 'kn' : 'en';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_KEY, lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: Language = prev === 'en' ? 'kn' : 'en';
      localStorage.setItem(LANG_KEY, next);
      return next;
    });
  }, []);

  const t = useCallback((key: string) => translations[language][key] || translations.en[key] || key, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

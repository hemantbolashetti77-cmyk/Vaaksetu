import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Home as HomeIcon,
  HeartPulse,
  Baby,
  ClipboardCheck,
  Users,
  FileBarChart2,
  LogIn,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export function Home() {
  const { user } = useAuth();
  const { language } = useLanguage();

  if (user) {
    return <Navigate to={user.role === 'patient' ? '/my-health' : '/dashboard'} replace />;
  }

  const options = [
    { icon: HomeIcon, label: language === 'kn' ? 'ಕುಟುಂಬ ನೋಂದಣಿ' : 'Register Family', desc: language === 'kn' ? 'ಕುಟುಂಬ ಮತ್ತು ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ' : 'Add families and members' },
    { icon: HeartPulse, label: language === 'kn' ? 'ಗರ್ಭಿಣಿಯರು' : 'Pregnant Women', desc: language === 'kn' ? 'ತಪಾಸಣೆ, IFA, ಕ್ಯಾಲ್ಸಿಯಂ, Td' : 'Checkups, IFA, Calcium & Td' },
    { icon: Baby, label: language === 'kn' ? 'ಮಕ್ಕಳ ಲಸಿಕೆ' : 'Child Vaccination', desc: language === 'kn' ? 'ಲಸಿಕೆ ದಿನಾಂಕ ಮತ್ತು ಪೋಲಿಯೋ' : 'Due dates & polio history' },
    { icon: ClipboardCheck, label: language === 'kn' ? 'ಮನೆ ಭೇಟಿ' : 'Home Visits', desc: language === 'kn' ? 'ಇಂದಿನ ಮತ್ತು ಬಾಕಿ ಭೇಟಿಗಳು' : "Today's & pending visits" },
    { icon: Users, label: language === 'kn' ? 'ರೋಗಿ ದಾಖಲೆ' : 'Patient Records', desc: language === 'kn' ? 'ಹೆಸರು ಅಥವಾ ಐಡಿಯಿಂದ ಹುಡುಕಿ' : 'Search by name or ID' },
    { icon: FileBarChart2, label: language === 'kn' ? 'ವರದಿಗಳು' : 'Reports', desc: language === 'kn' ? 'PDF ಮತ್ತು Excel ಡೌನ್‌ಲೋಡ್' : 'Download PDF or Excel' },
  ];

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="text-center space-y-4">
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#FFF5EE] border border-[#F5C4B3] text-sm font-medium text-[#D85A30]">
            {language === 'kn' ? 'ವಾಕ್‌ಸೇತು • ಆಶಾ ಕಾರ್ಯಕರ್ತರ ಸಹಾಯ' : 'Vaaksetu • Simple Healthcare Helper for ASHA Workers'}
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold text-[#2C2C2A] leading-tight">
            {language === 'kn' ? 'ಗ್ರಾಮದ ಆರೋಗ್ಯ ದಾಖಲೆ ಈಗ ಸುಲಭ' : 'Simple Village Health Records'}
          </h1>
          <p className="text-base sm:text-lg text-[#5F5E5A] max-w-2xl mx-auto">
            {language === 'kn'
              ? 'ಕುಟುಂಬಗಳು, ಗರ್ಭಿಣಿಯರು, ಮಕ್ಕಳ ಲಸಿಕೆಗಳು ಮತ್ತು ಮನೆ ಭೇಟಿಗಳನ್ನು ಕೈಯಾರೆ ಸುಲಭವಾಗಿ ದಾಖಲಿಸಿ.'
              : 'Easily record families, pregnant women, child vaccinations, and home visits on phone or computer.'}
          </p>
          <div className="pt-2">
            <Link to="/login">
              <Button variant="primary" size="lg" className="text-base px-8 py-3 gap-2">
                <LogIn size={20} />
                {language === 'kn' ? 'ಲಾಗಿನ್ ಆಗಿ ಪ್ರಾರಂಭಿಸಿ' : 'Sign In to Start'}
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <Link
                key={opt.label}
                to="/login"
                className="rounded-2xl border border-[#D3D1C7] bg-white p-6 hover:border-[#D85A30] transition-colors flex flex-col gap-3"
              >
                <div className="w-12 h-12 rounded-xl bg-[#FFF5EE] text-[#D85A30] flex items-center justify-center">
                  <Icon size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#2C2C2A]">{opt.label}</h2>
                  <p className="text-sm text-[#5F5E5A] mt-0.5">{opt.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#D3D1C7] bg-[#F1EFE8] p-4 text-center text-sm text-[#5F5E5A]">
          {language === 'kn'
            ? 'ಎಲ್ಲಾ ಮಾಹಿತಿಯನ್ನು ಅಧಿಕೃತ ಆಶಾ ಕಾರ್ಯಕರ್ತರು ಕೈಯಾರೆ ನಮೂದಿಸುತ್ತಾರೆ. ವೈದ್ಯಕೀಯ ಸಲಹೆಗಾಗಿ PHC ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.'
            : 'All records are entered manually by authorised workers. Please consult a qualified PHC doctor for medical advice.'}
        </div>
      </div>
    </PageWrapper>
  );
}

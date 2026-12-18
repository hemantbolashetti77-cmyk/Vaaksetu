import React from 'react';
import { Link } from 'react-router-dom';

/** Dark footer displayed at the bottom of pages with navigation links and medical disclaimer. */
export function Footer() {
  return (
    <footer className="bg-[#2C2C2A] text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl font-bold text-[#D85A30]">V</span>
              <span className="text-lg font-semibold">Vaaksetu</span>
            </div>
            <p className="text-sm text-[#888780] leading-relaxed">
              Your AI-powered medical companion. Speak your symptoms, get clear insights.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[#888780]">Navigation</h3>
            <ul className="space-y-2">
              {[['Dashboard', '/'], ['Voice Session', '/voice'], ['Chat', '/chat'], ['History', '/history']].map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="text-sm text-[#B4B2A9] hover:text-white transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[#888780]">Disclaimer</h3>
            <p className="text-xs text-[#888780] leading-relaxed">
              Vaaksetu is not a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of a qualified healthcare provider.
            </p>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-[#444441] text-xs text-[#888780] text-center">
          &copy; {new Date().getFullYear()} Vaaksetu. For informational purposes only.
        </div>
      </div>
    </footer>
  );
}

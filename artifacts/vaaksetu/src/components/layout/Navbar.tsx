import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const navLinks = [
  { label: 'Dashboard', to: '/' },
  { label: 'Voice', to: '/voice' },
  { label: 'Chat', to: '/chat' },
  { label: 'History', to: '/history' },
];

export function Navbar() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-sm border-b border-[#D3D1C7] transition-shadow duration-200 ${
        scrolled ? 'shadow-sm' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] rounded-lg px-1">
            <span className="text-2xl font-bold text-[#D85A30]">V</span>
            <span className="text-lg font-semibold text-[#2C2C2A]">Vaaksetu</span>
          </Link>

          <div className="hidden md:flex items-center gap-1 relative">
            {navLinks.map(link => {
              const isActive = location.pathname === link.to || (link.to !== '/' && location.pathname.startsWith(link.to));
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30] ${
                    isActive ? 'text-[#D85A30]' : 'text-[#5F5E5A] hover:text-[#2C2C2A] hover:bg-[#F1EFE8]'
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-indicator"
                      className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#D85A30] rounded-full"
                    />
                  )}
                </Link>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/voice">
              <Button variant="primary" size="sm">
                <Plus size={16} />
                New Session
              </Button>
            </Link>
          </div>

          <button
            className="md:hidden p-2 rounded-lg text-[#5F5E5A] hover:bg-[#F1EFE8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D85A30]"
            onClick={() => setMenuOpen(v => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-t border-[#D3D1C7] bg-white"
          >
            <div className="px-4 py-4 space-y-1">
              {navLinks.map(link => {
                const isActive = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`block px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#FFF5EE] text-[#D85A30]'
                        : 'text-[#5F5E5A] hover:bg-[#F1EFE8] hover:text-[#2C2C2A]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <div className="pt-2">
                <Link to="/voice" className="block">
                  <Button variant="primary" className="w-full justify-center">
                    <Plus size={16} />
                    New Session
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

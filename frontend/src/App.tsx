import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider, useAuth, type UserRole } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { OfflineProvider } from '@/context/OfflineContext';
import { Home } from '@/pages/Home';
import { Login } from '@/pages/Login';
import { Dashboard } from '@/pages/Dashboard';
import { Households } from '@/pages/Households';
import { Members } from '@/pages/Members';
import { MemberHistory } from '@/pages/MemberHistory';
import { Pregnancies } from '@/pages/Pregnancies';
import { Immunizations } from '@/pages/Immunizations';
import { Postnatal } from '@/pages/Postnatal';
import { GrowthNutrition } from '@/pages/GrowthNutrition';
import { Medicines } from '@/pages/Medicines';
import { Complaints } from '@/pages/Complaints';
import { HealthRecords } from '@/pages/HealthRecords';
import { Visits } from '@/pages/Visits';
import { Referrals } from '@/pages/Referrals';
import { FollowUps } from '@/pages/FollowUps';
import { Notifications } from '@/pages/Notifications';
import { Reports } from '@/pages/Reports';
import { Users } from '@/pages/Users';
import { AdminSettings } from '@/pages/AdminSettings';
import { PatientPortal } from '@/pages/PatientPortal';
import { NotFound } from '@/pages/NotFound';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactElement;
  roles?: UserRole[];
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1EFE8] flex items-center justify-center text-sm text-[#5F5E5A]">
        Verifying Vaaksetu session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ authRequired: true, from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'patient' ? '/my-health' : '/dashboard'} replace />;
  }

  return children;
}

function AnimatedRoutes() {
  const location = useLocation();
  const staffRoles: UserRole[] = ['admin', 'supervisor', 'asha'];
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />

        <Route path="/my-health" element={<ProtectedRoute><PatientPortal /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

        <Route path="/dashboard" element={<ProtectedRoute roles={staffRoles}><Dashboard /></ProtectedRoute>} />
        <Route path="/households" element={<ProtectedRoute roles={staffRoles}><Households /></ProtectedRoute>} />
        <Route path="/members" element={<ProtectedRoute roles={staffRoles}><Members /></ProtectedRoute>} />
        <Route path="/members/:id" element={<ProtectedRoute roles={staffRoles}><MemberHistory /></ProtectedRoute>} />
        <Route path="/pregnancies" element={<ProtectedRoute roles={staffRoles}><Pregnancies /></ProtectedRoute>} />
        <Route path="/immunizations" element={<ProtectedRoute roles={staffRoles}><Immunizations /></ProtectedRoute>} />
        <Route path="/postnatal" element={<ProtectedRoute roles={staffRoles}><Postnatal /></ProtectedRoute>} />
        <Route path="/growth" element={<ProtectedRoute roles={staffRoles}><GrowthNutrition /></ProtectedRoute>} />
        <Route path="/medicines" element={<ProtectedRoute roles={staffRoles}><Medicines /></ProtectedRoute>} />
        <Route path="/complaints" element={<ProtectedRoute roles={staffRoles}><Complaints /></ProtectedRoute>} />
        <Route path="/health-records" element={<ProtectedRoute roles={staffRoles}><HealthRecords /></ProtectedRoute>} />
        <Route path="/visits" element={<ProtectedRoute roles={staffRoles}><Visits /></ProtectedRoute>} />
        <Route path="/referrals" element={<ProtectedRoute roles={staffRoles}><Referrals /></ProtectedRoute>} />
        <Route path="/follow-ups" element={<ProtectedRoute roles={staffRoles}><FollowUps /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute roles={staffRoles}><Reports /></ProtectedRoute>} />
        <Route
          path="/users"
          element={
            <ProtectedRoute roles={['admin', 'supervisor']}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-settings"
          element={
            <ProtectedRoute roles={['admin', 'supervisor']}>
              <AdminSettings />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, '') || '';
  return (
    <LanguageProvider>
      <OfflineProvider>
        <AuthProvider>
          <BrowserRouter basename={base}>
            <AnimatedRoutes />
          </BrowserRouter>
        </AuthProvider>
      </OfflineProvider>
    </LanguageProvider>
  );
}

export default App;

import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function NotFound() {
  return (
    <PageWrapper>
      <div className="max-w-lg mx-auto px-4 py-20">
        <Card hoverable={false} className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF5EE] text-[#D85A30] flex items-center justify-center mx-auto text-2xl font-bold">
            404
          </div>
          <h1 className="text-2xl font-bold text-[#2C2C2A]">Page Not Found</h1>
          <p className="text-sm text-[#5F5E5A]">
            The ASHA HealthTrack page you requested could not be found or has moved.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link to="/">
              <Button variant="secondary" className="gap-1.5">
                <Home className="w-4 h-4" />
                Home
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button variant="primary" className="gap-1.5">
                <ArrowLeft className="w-4 h-4" />
                Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </PageWrapper>
  );
}

export default NotFound;

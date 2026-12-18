import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/button';

/** 404 fallback page shown when a user visits an unknown route. */
export function NotFound() {
  return (
    <PageWrapper>
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-8xl font-bold text-[#F5C4B3] mb-4" aria-hidden="true">404</div>
          <h1 className="text-2xl font-semibold text-[#2C2C2A] mb-2">Page not found</h1>
          <p className="text-[#5F5E5A] mb-8 max-w-xs">
            The page you're looking for doesn't exist or has been moved.
          </p>
          <Link to="/">
            <Button variant="primary">
              <Home size={16} />
              Back to Dashboard
            </Button>
          </Link>
        </motion.div>
      </div>
    </PageWrapper>
  );
}

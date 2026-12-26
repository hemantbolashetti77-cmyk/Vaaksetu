import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Check,
  RotateCcw,
  CalendarClock,
  Syringe,
  HeartPulse,
  Building2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/services/api';
import { formatShortDate } from '@/utils/exportReports';

interface NotificationItem {
  _id: string;
  type: 'followup_upcoming' | 'vaccination_due' | 'pregnancy_checkup' | 'referral_pending' | 'visit_overdue';
  title: string;
  message: string;
  dueDate?: string;
  relatedEntityType: string;
  relatedEntityId: string;
  isRead: boolean;
  createdAt: string;
}

const typeMeta: Record<
  NotificationItem['type'],
  { label: string; route: string; icon: React.ComponentType<{ className?: string }> }
> = {
  followup_upcoming: { label: 'Upcoming Follow-Up', route: '/follow-ups', icon: CalendarClock },
  vaccination_due: { label: 'Vaccination Due', route: '/immunizations', icon: Syringe },
  pregnancy_checkup: { label: 'Pregnancy Checkup', route: '/pregnancies', icon: HeartPulse },
  referral_pending: { label: 'Pending Referral', route: '/referrals', icon: Building2 },
  visit_overdue: { label: 'Overdue Visit / Task', route: '/visits', icon: AlertTriangle },
};

export function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const toggleRead = async (item: NotificationItem) => {
    await api.patch(`/notifications/${item._id}/read`, { isRead: !item.isRead });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    await loadNotifications();
  };

  const visible = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Badge variant="coral" className="mb-2">Module 10 • Date-Based Alerts</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C2C2A]">Notifications &amp; Reminders</h1>
            <p className="text-sm text-[#5F5E5A] mt-1">
              Rule-based reminders generated directly from MongoDB due dates for follow-ups, vaccinations, ANC checkups, referrals, and overdue visits.
            </p>
          </div>
          {unreadCount > 0 && (
            <Button variant="primary" onClick={markAllRead} className="gap-1.5">
              <CheckCheck className="w-4 h-4" />
              Mark All Read ({unreadCount})
            </Button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-full text-sm font-medium ${
              filter === 'all' ? 'bg-[#D85A30] text-white' : 'bg-white border border-[#D3D1C7] text-[#5F5E5A]'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`px-4 py-2 rounded-full text-sm font-medium ${
              filter === 'unread' ? 'bg-[#D85A30] text-white' : 'bg-white border border-[#D3D1C7] text-[#5F5E5A]'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {loading ? (
          <Card hoverable={false} className="p-8 text-center text-sm text-[#5F5E5A]">
            Checking due-date reminders in MongoDB...
          </Card>
        ) : visible.length === 0 ? (
          <Card hoverable={false} className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#D85A30] mx-auto" />
            <p className="text-base font-semibold text-[#2C2C2A]">No notifications in this view</p>
            <p className="text-sm text-[#5F5E5A]">All due-date reminders have been reviewed.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {visible.map((n) => {
              const meta = typeMeta[n.type] || typeMeta.followup_upcoming;
              const Icon = meta.icon;
              return (
                <Card
                  key={n._id}
                  hoverable={false}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    n.isRead ? 'opacity-80 bg-white' : 'bg-[#FFF5EE]/50 border-[#F5C4B3]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        n.isRead ? 'bg-[#F1EFE8] text-[#5F5E5A]' : 'bg-[#D85A30] text-white'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={n.isRead ? 'gray' : 'coral'}>{meta.label}</Badge>
                        <span className="text-xs font-medium text-[#5F5E5A]">{n.relatedEntityId}</span>
                        {n.dueDate && (
                          <span className="text-xs text-[#888780]">Due {formatShortDate(n.dueDate)}</span>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-[#2C2C2A] mt-1">{n.title}</h3>
                      <p className="text-sm text-[#5F5E5A] mt-0.5">{n.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Link to={meta.route}>
                      <Button size="sm" variant="outline" className="bg-white border-[#D3D1C7] gap-1">
                        Open Module
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                    <Button size="sm" variant="secondary" onClick={() => toggleRead(n)} className="gap-1">
                      {n.isRead ? <RotateCcw className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                      {n.isRead ? 'Mark Unread' : 'Mark Read'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

export default Notifications;

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Input, Label, NativeSelect, Textarea } from '@/components/ui/primitives.tsx';
import {
  deleteNotification,
  listAllUsers,
  listUserNotifications,
  markNotificationRead,
  sendAdminNotification,
} from '@/services/dataService.ts';
import { NOTIFICATION_TYPES, type NotificationType } from '../../packages/shared/constants/index.ts';
import { formatDateTime } from '@/lib/utils.ts';

export function NotificationsPage() {
  const { profile, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [targetUserId, setTargetUserId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<NotificationType>('INFO');

  const notificationsQuery = useQuery({
    queryKey: ['notifications', profile?.id],
    queryFn: listUserNotifications,
    enabled: Boolean(profile),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: listAllUsers,
    enabled: Boolean(isAdmin),
  });

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Notification removed');
    },
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      const uid = targetUserId || profile!.id;
      await sendAdminNotification(uid, title.trim(), message.trim(), type);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Notification sent');
      setTitle('');
      setMessage('');
    },
  });

  const items = notificationsQuery.data ?? [];

  return (
    <DashboardLayout title="Notifications" breadcrumb="Workspace">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className={isAdmin ? 'lg:col-span-2 space-y-4' : 'lg:col-span-3 space-y-4'}>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Inbox
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Card assignment alerts, activation confirmations, and workspace updates.
            </p>
          </div>

          {items.length === 0 ? (
            <Card className="p-12 text-center space-y-2">
              <Bell className="mx-auto h-6 w-6 text-slate-400" />
              <p className="text-sm font-medium text-slate-900 dark:text-white">All caught up</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No notifications right now.
              </p>
            </Card>
          ) : (
            <Card className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 p-4 ${n.isRead ? 'opacity-70' : ''}`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {n.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">{n.type}</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{n.message}</p>
                    <p className="text-xs text-slate-400 tabular-nums">{formatDateTime(n.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.isRead && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => readMutation.mutate(n.id)}
                        aria-label="Mark as read"
                      >
                        <Check className="h-4 w-4 text-emerald-600" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(n.id)}
                      aria-label="Delete notification"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>

        {isAdmin && (
          <Card className="p-5 h-fit space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Send Notification
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <Label>Recipient</Label>
                <NativeSelect value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
                  <option value="">Myself ({profile?.email})</option>
                  {(usersQuery.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <NativeSelect value={type} onChange={(e) => setType(e.target.value as NotificationType)}>
                  {NOTIFICATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Title</Label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Message</Label>
                <Textarea required value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={sendMutation.isPending}>
                <Send className="h-4 w-4" />
                Send
              </Button>
            </form>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}

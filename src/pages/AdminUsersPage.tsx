import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { DataTable, type SimpleColumn } from '@/components/ui/data-table.tsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.tsx';
import { Input, Label, NativeSelect } from '@/components/ui/primitives.tsx';
import { Button } from '@/components/ui/button.tsx';
import { adminCreateUser, adminUpdateUserRole, listAllUsers } from '@/services/dataService.ts';
import { USER_ROLES, type UserRole } from '../../packages/shared/constants/index.ts';
import type { AppUser } from '../../packages/shared/types/index.ts';
import { formatDate } from '@/lib/utils.ts';

export function AdminUsersPage() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('STAFF');

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: listAllUsers,
  });

  const createMutation = useMutation({
    mutationFn: () => adminCreateUser({ name, email, phone, password, role }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(`Created ${created.email} (${created.role})`);
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setRole('STAFF');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create user'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ target, nextRole, isActive }: { target: AppUser; nextRole: UserRole; isActive: boolean }) =>
      adminUpdateUserRole(target.id, nextRole, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('User permissions updated');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to update user'),
  });

  const columns: SimpleColumn<AppUser>[] = [
    {
      key: 'name',
      header: 'User',
      sortValue: (u) => u.name,
      render: (u) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (u) => u.role,
      render: (u) => (
        <NativeSelect
          className="h-8 w-44 text-xs"
          value={u.role}
          disabled={u.id === profile?.id}
          onChange={(e) =>
            updateMutation.mutate({ target: u, nextRole: e.target.value as UserRole, isActive: u.isActive })
          }
        >
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </NativeSelect>
      ),
    },
    {
      key: 'status',
      header: 'Account',
      sortValue: (u) => (u.isActive ? 'Active' : 'Suspended'),
      render: (u) => (
        <span
          className={`text-xs font-semibold ${
            u.isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
          }`}
        >
          {u.isActive ? 'Active' : 'Suspended'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      render: (u) => (
        <span className="text-xs tabular-nums text-slate-500">{formatDate(u.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <Button
          size="sm"
          variant="outline"
          disabled={u.id === profile?.id}
          onClick={() => updateMutation.mutate({ target: u, nextRole: u.role, isActive: !u.isActive })}
        >
          {u.isActive ? 'Suspend' : 'Activate'}
        </Button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Users"
      breadcrumb="Administration"
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            User & Role Management
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create Staff or Business Owner accounts, update RBAC roles, and revoke active sessions by suspending accounts.
          </p>
        </div>

        <DataTable
          rows={usersQuery.data ?? []}
          columns={columns}
          searchPlaceholder="Search name, email, or role..."
          searchText={(u) => `${u.name} ${u.email} ${u.role}`}
          emptyTitle="No users found"
          emptyDescription="Add users or let business owners register from the sign-in screen."
        />
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent title="Create user account" description="Provision a new Super Admin, Staff, or Business Owner account.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <NativeSelect value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Temporary password</Label>
                <Input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create User
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

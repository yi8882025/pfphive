import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { generationLogTime } from '@/shared/lib/generation-log-metrics';
import { CopyUserId } from '@/shared/blocks/table/copy-user-id';

import { PERMISSIONS, requirePermission } from '@/core/rbac';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { TableCard } from '@/shared/blocks/table';
import { Badge } from '@/shared/components/ui/badge';
import { getRemainingCredits } from '@/shared/models/credit';
import {
  getUsers,
  getUsersCount,
  getUserSources,
  User,
} from '@/shared/models/user';
import { getUserRoles } from '@/shared/services/rbac';
import { Crumb, Search } from '@/shared/types/blocks/common';
import { type Table } from '@/shared/types/blocks/table';

export default async function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    page?: number;
    pageSize?: number;
    email?: string;
    source?: string;
  }>;
}) {
  const { locale } = await params;

  // Check if user has permission to read users
  await requirePermission({
    code: PERMISSIONS.USERS_READ,
    redirectUrl: '/admin/no-permission',
    locale,
  });

  const t = await getTranslations('admin.users');

  const {
    page: pageNum,
    pageSize,
    email,
    source: rawSource,
  } = await searchParams;
  const source = rawSource === '__all__' ? undefined : rawSource;
  const page = Math.max(
    1,
    Math.min(1_000_000, Math.floor(Number(pageNum)) || 1)
  );
  const limit = Math.max(1, Math.min(100, Math.floor(Number(pageSize)) || 30));

  const total = await getUsersCount({
    email,
    source,
  });
  const users = await getUsers({
    email,
    source,
    page,
    limit,
  });

  const crumbs: Crumb[] = [
    { title: t('list.crumbs.admin'), url: '/admin' },
    { title: t('list.crumbs.users'), is_active: true },
  ];

  const search: Search = {
    name: 'email',
    title: t('list.search.email.title'),
    placeholder: t('list.search.email.placeholder'),
    value: email,
  };

  const table: Table = {
    columns: [
      {
        name: 'id',
        title: t('fields.id'),
        callback: (item: User) => (
          <CopyUserId
            id={item.id}
            label={t('detail.copy_id')}
            copied={t('detail.copied')}
          />
        ),
      },
      {
        name: 'name',
        title: t('fields.name'),
        callback: (item: User) => (
          <Link
            className="link-u"
            href={`/admin/users/${encodeURIComponent(item.id)}`}
          >
            {item.name}
          </Link>
        ),
      },
      {
        name: 'email',
        title: t('fields.email'),
        callback: (item: User) => (
          <Link
            className="link-u break-all"
            href={`/admin/users/${encodeURIComponent(item.id)}`}
          >
            {item.email}
          </Link>
        ),
      },
      {
        name: 'roles',
        title: t('fields.roles'),
        callback: async (item: User) => {
          const roles = await getUserRoles(item.id);

          return (
            <div className="flex flex-col gap-2">
              {roles.map((role) => (
                <Badge key={role.id} variant="outline">
                  {role.title}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        name: 'emailVerified',
        title: t('fields.email_verified'),
        type: 'label',
        placeholder: '-',
      },
      {
        name: 'remainingCredits',
        title: t('fields.remaining_credits'),
        callback: async (item: User) => {
          const credits = await getRemainingCredits(item.id);

          return <div className="text-foreground">{credits}</div>;
        },
      },
      {
        name: 'createdAt',
        title: t('fields.created_at'),
        callback: (item: User) => generationLogTime(item.createdAt),
      },
      { name: 'ip', title: t('fields.ip'), type: 'copy' },
      { name: 'locale', title: t('fields.locale') },
      { name: 'utmSource', title: t('fields.utm_source') },
      {
        name: 'actions',
        title: t('fields.actions'),
        type: 'dropdown',
        callback: (item: User) => [
          {
            name: 'edit',
            title: t('list.buttons.edit'),
            icon: 'RiEditLine',
            url: `/admin/users/${item.id}/edit`,
          },
          {
            name: 'edit-roles',
            title: t('list.buttons.edit_roles'),
            icon: 'Users',
            url: `/admin/users/${item.id}/edit-roles`,
          },
          {
            name: 'grant-credits',
            title: t('list.buttons.grant_credits'),
            icon: 'Coins',
            url: `/admin/users/${item.id}/grant-credits`,
          },
        ],
      },
    ],
    data: users,
    pagination: {
      total,
      page,
      limit,
    },
  };

  const sources = await getUserSources();

  return (
    <>
      <Header crumbs={crumbs} />
      <Main>
        <MainHeader title={t('list.title')} />
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <label className="grid gap-1">
            {t('fields.email')}
            <input
              className="border-input rounded-md border p-2"
              name="email"
              defaultValue={email}
              placeholder={search.placeholder}
            />
          </label>
          <label className="grid gap-1">
            {t('fields.utm_source')}
            <select
              className="border-input rounded-md border p-2"
              name="source"
              defaultValue={source === undefined ? '__all__' : source}
            >
              <option value="__all__">{t('detail.all_sources')}</option>
              {sources.map((value) => (
                <option key={value} value={value}>
                  {value || t('detail.none')}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-blue" type="submit">
            {t('detail.filter')}
          </button>
        </form>
        <TableCard table={table} />
      </Main>
    </>
  );
}

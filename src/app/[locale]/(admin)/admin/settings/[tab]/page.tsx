import { getTranslations, setRequestLocale } from 'next-intl/server';

import { PERMISSIONS, requireAllPermissions } from '@/core/rbac';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { FormCard } from '@/shared/blocks/form';
import { getConfigs, saveConfigs } from '@/shared/models/config';
import { getUserInfo } from '@/shared/models/user';
import {
  getSettingGroups,
  getSettings,
  getSettingTabs,
  localizeSettings,
} from '@/shared/services/settings';
import { Crumb } from '@/shared/types/blocks/common';
import { Form as FormType } from '@/shared/types/blocks/form';

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: string; tab: string }>;
}) {
  const { locale, tab } = await params;
  setRequestLocale(locale);

  // Check if user has permission to read settings
  await requireAllPermissions({
    codes: [PERMISSIONS.SETTINGS_READ, PERMISSIONS.SETTINGS_WRITE],
    redirectUrl: '/admin/no-permission',
    locale,
  });

  const configs = await getConfigs();
  const privateKeyConfigured = !!(
    process.env.WAFFO_PRIVATE_KEY || process.env.waffo_private_key
  )?.trim();

  const { settings, groups: settingGroups } = await localizeSettings(
    await getSettings(),
    await getSettingGroups()
  );

  const t = await getTranslations('admin.settings');
  const updatedMessage = t('edit.messages.updated');
  const initialRoleError = t('edit.messages.initial_role_admin_forbidden');

  const crumbs: Crumb[] = [
    { title: t('edit.crumbs.admin'), url: '/admin' },
    { title: t('edit.crumbs.settings'), is_active: true },
  ];

  const tabs = await getSettingTabs(tab ?? 'auth');

  const handleSubmit = async (data: FormData, passby: any) => {
    'use server';

    const user = await getUserInfo();

    if (!user) {
      throw new Error('no auth');
    }

    await requireAllPermissions({
      codes: [PERMISSIONS.SETTINGS_READ, PERMISSIONS.SETTINGS_WRITE],
      locale,
    });

    const allowed = (await getSettings()).filter(
      (setting) => setting.tab === tab && setting.group === passby?.provider
    );
    const changes: Record<string, string> = {};
    data.forEach((value, name) => {
      if (
        typeof value === 'string' &&
        allowed.some((setting) => setting.name === name)
      ) {
        changes[name] = value.trim();
      }
    });
    try {
      await saveConfigs(changes);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'initial_role_admin_forbidden'
      ) {
        return { status: 'error', message: initialRoleError };
      }
      throw error;
    }

    return {
      status: 'success',
      message: updatedMessage,
    };
  };

  let forms: FormType[] = [];

  settingGroups.forEach((group) => {
    if (group.tab !== tab) {
      return;
    }

    forms.push({
      title: group.title,
      description: group.description,
      fields: settings
        .filter((setting) => setting.group === group.name)
        .map((setting) => ({
          name: setting.name,
          title: setting.title,
          type: setting.type as any,
          placeholder: setting.placeholder,
          group: setting.group,
          options: setting.options,
          tip: setting.tip,
          value: setting.value,
          attributes: setting.attributes,
        })),
      passby: {
        provider: group.name,
        tab: group.tab,
      },
      // Pass only this group's declared fields; never serialize server-only keys.
      data: Object.fromEntries(
        settings
          .filter((setting) => setting.group === group.name)
          .map((setting) => [setting.name, configs[setting.name]])
      ),
      submit: {
        button: {
          title: t('edit.buttons.submit'),
        },
        handler: handleSubmit as any,
      },
    });
  });

  return (
    <>
      <Header crumbs={crumbs} />
      <Main>
        <MainHeader title={t('edit.title')} tabs={tabs} />
        {tab === 'payment' && (
          <p className="mb-6 text-sm">
            {t('waffo_key_status')}:{' '}
            {privateKeyConfigured ? t('configured') : t('not_configured')}
          </p>
        )}
        {forms.map((form) => (
          <FormCard
            key={form.title}
            title={form.title}
            description={form.description}
            form={form}
            className="mb-8 md:max-w-xl"
            defaultCollapsed={false}
            collapsible={true}
          />
        ))}
      </Main>
    </>
  );
}

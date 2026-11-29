// Signup is public. Neither a reserved role name nor admin permissions may
// be assigned automatically, including custom roles later promoted to admin.
export function isReservedInitialRole(name: string) {
  return ['admin', 'super_admin', 'super-admin', 'superadmin'].includes(
    name.trim().toLowerCase()
  );
}

export function isAdminPermission(code: string) {
  return code === '*' || code === 'admin' || code.startsWith('admin.');
}

import type { Metadata } from 'next';

// an error page for signed-in users without access: never indexed
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function NoPermissionPage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center">
      <h1 className="text-2xl font-normal">Access denied</h1>
    </div>
  );
}

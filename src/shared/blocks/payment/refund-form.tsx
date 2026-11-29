'use client';
import { useActionState } from 'react';
import { Button } from '@/shared/components/ui/button';

export function RefundForm({
  action,
  confirm,
  pending,
}: {
  action: (
    previous: { message: string; done: boolean },
    data: FormData
  ) => Promise<{ message: string; done: boolean }>;
  confirm: string;
  pending: string;
}) {
  const [state, submit, busy] = useActionState(action, {
    message: '',
    done: false,
  });
  return (
    <form action={submit} className="space-y-4">
      <Button
        className="min-h-11 cursor-pointer active:translate-y-px disabled:cursor-not-allowed"
        disabled={busy || state.done}
        type="submit"
        aria-busy={busy}
      >
        {busy ? pending : confirm}
      </Button>
      <p className="min-h-6 break-words" role="status" aria-live="polite">
        {state.message}
      </p>
    </form>
  );
}

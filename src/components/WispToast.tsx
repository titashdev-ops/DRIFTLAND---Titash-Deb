import { Sparkles, X } from 'lucide-react';

export interface ActiveWispToast {
  id: number;
  title: string;
  message: string;
  badge?: string;
}

interface WispToastProps {
  toast: ActiveWispToast | null;
  onDismiss: () => void;
}

export function WispToast({ toast, onDismiss }: WispToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center px-4 md:bottom-8"
    >
      {toast && (
        <div
          key={toast.id}
          data-testid="wisp-toast"
          data-motion-tier="micro"
          className="wisp-toast-enter pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-[#FBFAF7] px-4 py-3.5 text-[#23283B] shadow-[0_18px_48px_-16px_rgba(35,40,59,0.28)] ring-1 ring-[#F5C86B]/80"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5C86B]/45 text-[#23283B]"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-label text-[11px] font-bold tracking-[0.08em] text-[#23283B]">
                {toast.title}
              </span>
              {toast.badge && (
                <span className="rounded-full bg-[#F5C86B]/55 px-2 py-0.5 font-mono-label text-[10px] font-bold text-[#23283B]">
                  {toast.badge}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#23283B]/86 sm:text-[13px]">
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#23283B]/72 transition-colors hover:bg-[#23283B]/8 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

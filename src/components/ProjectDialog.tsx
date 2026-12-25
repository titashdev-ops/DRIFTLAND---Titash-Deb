import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, RotateCcw, X } from 'lucide-react';
import { CONTACT_LINKS, OFFERS } from '../data/world';
import {
  EMPTY_BRIEF_DRAFT,
  buildThreeFieldMailtoHref,
  clearBriefDraft,
  formatBriefSummary,
  readBriefDraft,
  writeBriefDraft,
  type ThreeFieldBrief,
} from '../utils/flight';
import { trackFunnelEvent } from '../utils/analytics';

interface ProjectDialogProps {
  open: boolean;
  preselectedOffer?: string | null;
  onClose: () => void;
}

const OFFER_OPTIONS = OFFERS.map((o) => o.title);

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for restricted iframes / headless browsers
    }
  }
  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    helper.style.top = '0';
    document.body.appendChild(helper);
    helper.focus();
    helper.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(helper);
    return ok;
  } catch {
    return false;
  }
}

export function ProjectDialog({ open, preselectedOffer, onClose }: ProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [draft, setDraft] = useState<ThreeFieldBrief>(() => {
    if (typeof window === 'undefined') return { ...EMPTY_BRIEF_DRAFT };
    try {
      return readBriefDraft(window.localStorage);
    } catch {
      return { ...EMPTY_BRIEF_DRAFT };
    }
  });
  const [error, setError] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (preselectedOffer && OFFER_OPTIONS.includes(preselectedOffer)) {
      setDraft((curr) => {
        const next = { ...curr, offer: preselectedOffer };
        try {
          writeBriefDraft(window.localStorage, next);
        } catch {
          // Ignore storage restrictions
        }
        return next;
      });
    }
  }, [preselectedOffer]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (!openerRef.current && document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCloseDialog = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    const opener = openerRef.current;
    openerRef.current = null;
    onClose();
    if (opener && opener.isConnected && typeof opener.focus === 'function') {
      window.requestAnimationFrame(() => {
        opener.focus();
      });
    }
  };

  const updateField = (patch: Partial<ThreeFieldBrief>) => {
    setDraft((curr) => {
      const next = { ...curr, ...patch };
      try {
        writeBriefDraft(window.localStorage, next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
    if (error && (patch.stuck !== undefined || patch.email !== undefined)) {
      setError('');
    }
  };

  const handleClearDraft = () => {
    setDraft({ ...EMPTY_BRIEF_DRAFT });
    setError('');
    try {
      clearBriefDraft(window.localStorage);
    } catch {
      // Ignore storage restrictions
    }
  };

  const hasDraftContent = Boolean(
    draft.stuck.trim() || draft.constraint.trim() || draft.email.trim() || draft.offer.trim()
  );

  const summaryText = formatBriefSummary(draft, CONTACT_LINKS.email);
  const mailtoHref = buildThreeFieldMailtoHref(CONTACT_LINKS.email, draft);

  const handleCopySummary = async () => {
    trackFunnelEvent('contact_click', { channel: 'copy_summary', location: 'brief' });
    const ok = await copyTextSafe(summaryText);
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    }
  };

  const handleCopyEmail = async () => {
    trackFunnelEvent('contact_click', { channel: 'copy_email', location: 'brief' });
    const ok = await copyTextSafe(CONTACT_LINKS.email);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2400);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleCloseDialog}
      onCancel={(event) => {
        event.preventDefault();
        handleCloseDialog();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleCloseDialog();
        }
      }}
      aria-labelledby="project-dialog-title"
      data-testid="project-brief-dialog"
      className="m-auto max-h-[92vh] w-[min(94vw,580px)] overflow-y-auto rounded-[26px] border-0 bg-[#FBFAF7] p-0 text-[#23283B] shadow-xl ring-1 ring-[#23283B]/12"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/72">
              Start a project
            </p>
            <h2
              id="project-dialog-title"
              className="font-display mt-2 text-xl font-bold tracking-[-0.025em] text-[#23283B] sm:text-2xl"
            >
              3-field brief
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseDialog}
            aria-label="Close project inquiry dialog"
            data-testid="brief-close-btn"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF2FF] text-[#23283B] transition-colors hover:bg-[#DDE7F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#23283B]/72">
          Drafts persist locally. Open in email or copy the summary.
        </p>

        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.stuck.trim()) {
              setError('Add one line on the problem before opening email.');
              return;
            }
            setError('');
            trackFunnelEvent('contact_click', { channel: 'mailto', location: 'brief' });
            window.location.href = mailtoHref;
          }}
        >
          {/* Optional selected offer tag */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EAF2FF]/65 px-3.5 py-2.5 ring-1 ring-[#23283B]/8">
            <label htmlFor="brief-offer" className="font-mono-label text-[10px] tracking-[0.12em] text-[#23283B]/72">
              Engagement
            </label>
            <select
              id="brief-offer"
              data-testid="brief-offer-select"
              value={draft.offer}
              onChange={(event) => updateField({ offer: event.target.value })}
              className="max-w-[260px] rounded-lg bg-white/85 px-2.5 py-1 text-xs font-medium text-[#23283B] ring-1 ring-[#23283B]/12 focus:outline-none focus:ring-2 focus:ring-[#23283B]"
            >
              <option value="">General brief / decide together</option>
              {OFFER_OPTIONS.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          </div>

          {/* Field 1: What's stuck */}
          <div>
            <label htmlFor="brief-stuck" className="block text-xs font-semibold text-[#23283B]/85">
              1. What&apos;s stuck
            </label>
            <textarea
              id="brief-stuck"
              data-testid="brief-stuck-input"
              rows={3}
              value={draft.stuck}
              onChange={(event) => updateField({ stuck: event.target.value })}
              placeholder="Bottleneck, prototype goal, or system question."
              className="mt-1.5 w-full resize-y rounded-xl bg-[#EAF2FF]/55 px-3.5 py-2.5 text-sm text-[#23283B] placeholder:text-[#23283B]/70 ring-1 ring-[#23283B]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#23283B]"
            />
          </div>

          {/* Field 2: Constraint */}
          <div>
            <label htmlFor="brief-constraint" className="block text-xs font-semibold text-[#23283B]/85">
              2. Constraint
            </label>
            <input
              id="brief-constraint"
              data-testid="brief-constraint-input"
              type="text"
              value={draft.constraint}
              onChange={(event) => updateField({ constraint: event.target.value })}
              placeholder="Timeline (2–3 weeks), stack, compliance, or budget."
              className="mt-1.5 w-full rounded-xl bg-[#EAF2FF]/55 px-3.5 py-2.5 text-sm text-[#23283B] placeholder:text-[#23283B]/70 ring-1 ring-[#23283B]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#23283B]"
            />
          </div>

          {/* Field 3: Email */}
          <div>
            <label htmlFor="brief-email" className="block text-xs font-semibold text-[#23283B]/85">
              3. Email
            </label>
            <input
              id="brief-email"
              data-testid="brief-email-input"
              type="email"
              value={draft.email}
              onChange={(event) => updateField({ email: event.target.value })}
              placeholder="you@domain.com"
              className="mt-1.5 w-full rounded-xl bg-[#EAF2FF]/55 px-3.5 py-2.5 text-sm text-[#23283B] placeholder:text-[#23283B]/70 ring-1 ring-[#23283B]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#23283B]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#a2361c]">
              {error}
            </p>
          )}

          {/* Always-visible copyable summary + no-mail-client fallback */}
          <div className="rounded-2xl bg-[#F6E7F2]/45 p-4 ring-1 ring-[#23283B]/10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-[#23283B]/72">
                Copyable summary
              </span>
              <button
                type="button"
                data-testid="brief-copy-summary-btn"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#23283B] ring-1 ring-[#23283B]/12 transition-colors hover:bg-[#EAF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Summary copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy summary</span>
                  </>
                )}
              </button>
            </div>
            <pre
              data-testid="brief-summary-preview"
              className="mt-2.5 max-h-36 overflow-auto whitespace-pre-wrap break-words font-mono-label text-[11px] leading-relaxed text-[#23283B]/84"
            >
              {summaryText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                data-testid="brief-mailto-btn"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FF7A59] px-6 py-2.5 text-sm font-semibold text-[#23283B] transition-colors hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Open in email app</span>
              </button>
              <a
                href={mailtoHref}
                data-testid="brief-raw-mailto-link"
                className="sr-only"
                tabIndex={-1}
              >
                Mailto link
              </a>
            </div>

            {hasDraftContent && (
              <button
                type="button"
                data-testid="brief-clear-draft-btn"
                onClick={handleClearDraft}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#23283B]/74 transition-colors hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear draft</span>
              </button>
            )}
          </div>

          {/* Raw email fallback for devices with no mail client configured */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#23283B]/10 pt-3.5 text-xs text-[#23283B]/72">
            <span>
              Without a mail app, write to{' '}
              <a
                href={`mailto:${CONTACT_LINKS.email}`}
                onClick={() => trackFunnelEvent('contact_click', { channel: 'email', location: 'brief' })}
                className="font-mono-label font-bold text-[#23283B] underline decoration-[#23283B]/30 underline-offset-2 hover:decoration-[#FF7A59]"
              >
                {CONTACT_LINKS.email}
              </a>
            </span>
            <button
              type="button"
              data-testid="brief-copy-email-btn"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-3 py-1 font-mono-label text-[11px] font-bold text-[#23283B] ring-1 ring-[#23283B]/10 transition-colors hover:bg-[#DDE7F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Copy email</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

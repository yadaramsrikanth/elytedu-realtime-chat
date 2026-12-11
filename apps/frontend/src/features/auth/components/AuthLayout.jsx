import { Lock, MessageSquare, ShieldCheck } from 'lucide-react';
import AuthBrandingPanel from './AuthBrandingPanel';

function AuthLayout({
  eyebrow = 'Connectly Workspace',
  title,
  subtitle,
  brandHeadline,
  brandSupportingText,
  tone = 'default',
  children,
}) {
  const isCalm = tone === 'calm';

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden lg:h-screen lg:flex-row lg:overflow-hidden">
      <AuthBrandingPanel
        headline={brandHeadline}
        supportingText={brandSupportingText}
      />

      <main className="relative flex flex-1 flex-col overflow-y-auto bg-[#F1F0FF] px-6 py-6 sm:px-12 sm:py-8 lg:w-[55%] lg:px-16 lg:py-8 xl:px-24">
        {/* Subtle radial lighting for lavender depth */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            isCalm
              ? 'bg-[radial-gradient(60%_50%_at_92%_6%,rgba(79,70,229,0.07),transparent_70%),radial-gradient(50%_45%_at_10%_94%,rgba(124,58,237,0.05),transparent_72%)]'
              : 'bg-[radial-gradient(60%_50%_at_90%_8%,rgba(124,58,237,0.09),transparent_68%),radial-gradient(50%_45%_at_8%_92%,rgba(79,70,229,0.08),transparent_70%)]'
          }`}
        />

        {/* Faint dot matrix texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(79,70,229,0.10)_1px,transparent_1px)] [background-size:24px_24px] opacity-25"
        />

        {/* Quiet geometric hairline arcs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-32 h-80 w-80 rounded-full border border-[#4F46E5]/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full border border-[#7C3AED]/[0.06]"
        />

        {/* Single aligned editorial column for header tag, form, and footer */}
        <div className="relative z-10 mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-between gap-6 lg:mx-0">
          {/* Top-level identity detail */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-ink">
                Connectly
              </span>
            </div>

            <span className="hidden items-center gap-2 text-xs font-medium tracking-wide text-slate-500 lg:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-primary/60"
              />
              Connectly · Member Access
            </span>
          </div>

          {/* Vertically balanced form composition */}
          <div className="my-auto py-2">
            <header className="mb-6 space-y-2">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                {isCalm ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent"
                  />
                )}
                {eyebrow}
              </p>

              <h2 className="text-3xl font-bold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[34px]">
                {title}
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-muted">
                {subtitle}
              </p>

              <div aria-hidden="true" className="pt-1.5">
                <div className="h-[2px] w-10 rounded-full bg-gradient-to-r from-primary to-accent" />
              </div>
            </header>

            {children}
          </div>

          {/* Refined secure-session footer */}
          <footer className="flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden="true" />
            <span>Secure token-authenticated session</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;

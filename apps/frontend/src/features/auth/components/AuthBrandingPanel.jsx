import { MessageSquare } from 'lucide-react';

function AuthBrandingPanel({
  headline = 'Conversations that bring people together.',
  supportingText = 'A simpler way to stay connected with the people who matter.',
}) {
  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-[#5B3FE9] to-accent p-10 text-white lg:flex lg:w-[45%] lg:flex-col lg:justify-between xl:p-14">
      {/* Subtle CSS-only abstract background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-indigo-950/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:24px_24px] opacity-30"
      />

      {/* Brand mark */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
          <MessageSquare className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <span className="text-xl font-semibold tracking-tight">Connectly</span>
      </div>

      {/* Main value proposition */}
      <div className="relative z-10 max-w-md space-y-5">
        <h1 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
          {headline}
        </h1>
        <p className="text-base leading-relaxed text-indigo-100/90">
          {supportingText}
        </p>

        {/* Minimal abstract chat-preview motif */}
        <div aria-hidden="true" className="pt-4 space-y-3">
          <div className="w-4/5 rounded-2xl rounded-bl-sm bg-white/12 px-4 py-3 ring-1 ring-white/15 backdrop-blur-xs">
            <div className="h-2 w-24 rounded-full bg-white/60" />
            <div className="mt-2 h-2 w-44 rounded-full bg-white/35" />
          </div>
          <div className="ml-auto w-3/4 rounded-2xl rounded-br-sm bg-white/20 px-4 py-3 ring-1 ring-white/25 backdrop-blur-xs">
            <div className="h-2 w-36 rounded-full bg-white/75" />
            <div className="mt-2 h-2 w-20 rounded-full bg-white/40" />
          </div>
        </div>
      </div>

      <p className="relative z-10 text-xs text-indigo-100/70">
        Real-time messaging, built for clarity and speed.
      </p>
    </aside>
  );
}

export default AuthBrandingPanel;

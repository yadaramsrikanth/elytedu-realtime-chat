import { LogOut, MessageSquare } from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';

function ChatHeader({ username, isLoadingUser = false, onLogout }) {
  const displayLabel = username || 'Member';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.25)]">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </div>
        <span className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
          Connectly
        </span>
      </div>

      {/* Compact account control */}
      <div className="flex items-center gap-1 rounded-xl border border-border bg-background/80 p-1">
        {isLoadingUser ? (
          <div
            aria-label="Loading account"
            className="flex items-center gap-2 px-1.5 py-0.5"
          >
            <span className="h-7 w-7 animate-pulse rounded-full bg-slate-200" />
            <span className="hidden h-3.5 w-20 animate-pulse rounded-md bg-slate-200 sm:inline-block" />
          </div>
        ) : (
          <div className="flex items-center gap-2 px-1.5 py-0.5">
            <Avatar name={displayLabel} size="xs" isOnline />
            <span className="hidden max-w-[140px] truncate text-[13px] font-medium text-ink sm:inline">
              {displayLabel}
            </span>
          </div>
        )}

        <div aria-hidden="true" className="h-4 w-px bg-border" />

        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}

export default ChatHeader;

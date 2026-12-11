import { useMemo, useRef, useState } from 'react';
import { MessageSquarePlus, Search, X } from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';

const TABS = [
  { id: 'people', label: 'People' },
  { id: 'chats', label: 'Chats' },
];

const formatLastSeen = (lastSeen) => {
  if (!lastSeen) {
    return 'Offline';
  }
  const date = new Date(lastSeen);
  if (Number.isNaN(date.getTime())) {
    return 'Offline';
  }
  return `Last seen ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
};

const formatMessageTime = (timestamp) => {
  if (!timestamp) {
    return '';
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const getLastMessagePreview = (lastMessage) => {
  if (!lastMessage) {
    return 'No messages yet';
  }
  if (lastMessage.isDeleted) {
    return 'This message was deleted';
  }
  if (lastMessage.type === 'text') {
    return lastMessage.text || '';
  }
  if (lastMessage.type === 'video') {
    return 'Video message';
  }
  if (lastMessage.type === 'voice') {
    return 'Voice message';
  }
  return `[${lastMessage.type}]`;
};

function DirectoryPanel({
  users = [],
  conversations = [],
  selectedConversationId,
  selectedUserId,
  isLoading = false,
  error = '',
  onSelectUser,
}) {
  const [activeTab, setActiveTab] = useState('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const tabRefs = useRef({});

  const { visibleItems, totalUnread } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const unreadSum = conversations.reduce(
      (sum, conv) => sum + (conv.unreadCount || 0),
      0
    );

    if (activeTab === 'people') {
      const filteredUsers = users.filter((user) =>
        !query ? true : user.username.toLowerCase().includes(query)
      );
      return { visibleItems: filteredUsers, totalUnread: unreadSum };
    }

    const filteredConversations = conversations.filter((conv) => {
      if (!query) {
        return true;
      }
      return (conv.otherParticipant?.username || '')
        .toLowerCase()
        .includes(query);
    });

    return { visibleItems: filteredConversations, totalUnread: unreadSum };
  }, [users, conversations, activeTab, searchQuery]);

  const handleTabKeyDown = (event, index) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }

    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + direction + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  return (
    <aside className="flex h-full flex-col bg-surface md:border-l md:border-border">
      {/* Directory Header, Segmented Tabs & Search */}
      <div className="space-y-3 border-b border-border px-4 pt-4 pb-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Discover people
          </h2>
          <span className="rounded-full bg-lavender px-2 py-0.5 text-[11px] font-semibold text-primary">
            {visibleItems.length}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Directory views"
          className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-0.5"
        >
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            const badge = tab.id === 'chats' ? totalUnread : 0;

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`directory-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="directory-tabpanel"
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                  isActive
                    ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-lavender px-1.5 py-0.2 text-[10px] font-semibold text-primary">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={
              activeTab === 'people'
                ? 'Search people...'
                : 'Search conversations...'
            }
            aria-label="Search directory"
            className="block w-full rounded-lg border border-border bg-background py-1.5 pr-8 pl-8 text-[13px] text-ink placeholder:text-muted/70 transition-colors focus:border-primary focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-primary/10"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable User / Conversation List */}
      <div
        id="directory-tabpanel"
        role="tabpanel"
        aria-labelledby={`directory-tab-${activeTab}`}
        className="flex-1 space-y-0.5 overflow-y-auto p-2"
      >
        {isLoading ? (
          <div className="space-y-2 p-2" aria-label="Loading directory">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
                  <div className="h-2.5 w-40 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center text-sm text-danger" role="alert">
            {error}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted">
            {searchQuery
              ? 'No matching users found.'
              : activeTab === 'people'
                ? 'No registered users yet.'
                : 'No conversations yet.'}
          </div>
        ) : activeTab === 'people' ? (
          visibleItems.map((user) => {
            const isSelected = user._id === selectedUserId;

            return (
              <button
                key={user._id}
                type="button"
                onClick={() => onSelectUser(user._id, user)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                  isSelected
                    ? 'bg-lavender ring-1 ring-primary/20'
                    : 'hover:bg-background'
                }`}
              >
                <Avatar name={user.username} size="md" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-[13px] font-semibold ${
                        isSelected ? 'text-primary' : 'text-ink'
                      }`}
                    >
                      {user.username}
                    </span>
                    <MessageSquarePlus
                      className="h-3.5 w-3.5 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>

                  <p className="mt-0.5 truncate text-xs text-muted">
                    {formatLastSeen(user.lastSeen)}
                  </p>
                </div>
              </button>
            );
          })
        ) : (
          visibleItems.map((conv) => {
            const participant = conv.otherParticipant;
            const participantName = participant?.username || 'Unknown user';
            const isSelected = conv._id === selectedConversationId;
            const hasUnread = (conv.unreadCount || 0) > 0;
            const timeLabel = formatMessageTime(conv.lastMessageAt);

            return (
              <button
                key={conv._id}
                type="button"
                onClick={() =>
                  participant?._id && onSelectUser(participant._id, participant)
                }
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                  isSelected
                    ? 'bg-lavender ring-1 ring-primary/20'
                    : hasUnread
                      ? 'bg-workspace hover:bg-lavender/60'
                      : 'hover:bg-background'
                }`}
              >
                <Avatar name={participantName} size="md" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-[13px] font-semibold ${
                        isSelected ? 'text-primary' : 'text-ink'
                      }`}
                    >
                      {participantName}
                    </span>

                    {timeLabel && (
                      <span
                        className={`shrink-0 text-[11px] ${
                          hasUnread
                            ? 'font-semibold text-primary'
                            : 'text-muted'
                        }`}
                      >
                        {timeLabel}
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-xs ${
                        hasUnread ? 'font-medium text-ink' : 'text-muted'
                      }`}
                    >
                      {getLastMessagePreview(conv.lastMessage)}
                    </p>

                    {hasUnread && (
                      <span className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

export default DirectoryPanel;

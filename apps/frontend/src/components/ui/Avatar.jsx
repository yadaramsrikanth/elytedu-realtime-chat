const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-11 w-11 text-sm',
};

// Curated Connectly avatar tones (indigo, violet, soft lavender, slate-indigo).
const AVATAR_TONES = [
  'bg-[#E0E7FF] text-[#3730A3] ring-1 ring-[#4F46E5]/15',
  'bg-[#EDE9FE] text-[#5B21B6] ring-1 ring-[#7C3AED]/15',
  'bg-[#F1F0FF] text-[#4F46E5] ring-1 ring-[#4F46E5]/15',
  'bg-[#E8EAF6] text-[#312E81] ring-1 ring-[#312E81]/12',
];

const getInitials = (name = '') => {
  const cleaned = name.trim();
  if (!cleaned) {
    return '?';
  }
  const parts = cleaned.split(/[_\s.-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
};

const getToneClass = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
};

function Avatar({ name, size = 'md', isOnline }) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const toneClass = getToneClass(name);

  return (
    <div className="relative inline-flex shrink-0">
      <div
        aria-hidden="true"
        className={`flex items-center justify-center rounded-full font-semibold select-none ${sizeClass} ${toneClass}`}
      >
        {getInitials(name)}
      </div>

      {typeof isOnline === 'boolean' && (
        <span
          aria-label={isOnline ? 'Online' : 'Offline'}
          className={`absolute right-0 bottom-0 block h-2.5 w-2.5 rounded-full ring-2 ring-white ${
            isOnline ? 'bg-success' : 'bg-slate-300'
          }`}
        />
      )}
    </div>
  );
}

export default Avatar;

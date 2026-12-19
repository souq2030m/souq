import React from 'react';

const box = (className: string, bg: string, child: React.ReactNode) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect width="24" height="24" rx="6" fill={bg} />
    {child}
  </svg>
);

export function SocialPlatformMark({ type, className = 'w-6 h-6' }: { type: string; className?: string }) {
  const key = String(type || '').toUpperCase();
  if (key === 'INSTAGRAM') {
    const gid = React.useId().replace(/:/g, '');
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect width="24" height="24" rx="6" fill={`url(#ig-${gid})`} />
        <path d="M12 7C9.24 7 7 9.24 7 12s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zm0 8.2A3.2 3.2 0 1112 8.8a3.2 3.2 0 010 6.4zm5.1-8.5a1.1 1.1 0 11-2.2 0 1.1 1.1 0 012.2 0z" fill="#fff" />
        <defs>
          <radialGradient id={`ig-${gid}`} cx="20%" cy="100%" r="140%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="40%" stopColor="#fd5949" />
            <stop offset="70%" stopColor="#d6249f" />
            <stop offset="100%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
      </svg>
    );
  }
  if (key === 'FACEBOOK') {
    return box(className, '#1877F2', <path d="M15.5 12.05h-2.25v7.95h-3.3v-7.95H8.25V9.25h1.7V7.47c0-2.3 1.37-3.47 3.5-3.47 1.02 0 1.9.08 2.16.11v2.5h-1.48c-1.12 0-1.38.53-1.38 1.35v1.29h2.8l-.37 2.8z" fill="#fff" />);
  }
  if (key === 'TIKTOK') {
    return box(
      className,
      '#111111',
      <path d="M15.85 7.35c-.72-.48-1.2-1.2-1.36-2.08h-2v8.24a2.16 2.16 0 11-2.16-2.16c.24 0 .48.03.72.08V9.35a4.24 4.24 0 00-.72-.08 4.24 4.24 0 104.24 4.24V8.7a6.24 6.24 0 003.44 1.04V7.66a4.4 4.4 0 01-2.16-.31z" fill="#fff" />,
    );
  }
  if (key === 'TWITTER') {
    return box(className, '#000000', <path d="M17.4 5h2.1l-4.6 5.3 5.4 7.7h-4.2l-3.3-4.4-3.8 4.4H6.9l4.9-5.7L6.6 5h4.3l3 4 3.5-4zM16.6 16.7h1.2L9.5 6.2H8.3l8.3 10.5z" fill="#fff" />);
  }
  if (key === 'SNAPCHAT') {
    return box(className, '#FFFC00', <path d="M12 6.5c-2.3 0-3.8 1.7-3.8 3.5 0 .7.3 1.5.5 2.1-.3.1-.7.2-1 .3-.3.1-.5.3-.5.6 0 .4.4.6.8.6.2 0 .5-.1.7-.1.3.8.9 1.4 1.8 1.6-.4.4-1.1.7-1.8.8-.4 0-.6.2-.6.4 0 .3.4.6 1.1.7.5.1 1.1.1 1.7-.2.7.7 1.4 1.1 2.4 1.1s1.7-.4 2.4-1.1c.6.3 1.2.3 1.7.2.7-.1 1.1-.4 1.1-.7 0-.2-.2-.4-.6-.4-.7-.1-1.4-.4-1.8-.8.9-.2 1.5-.8 1.8-1.6.2 0 .5.1.7.1.4 0 .8-.2.8-.6 0-.3-.2-.5-.5-.6-.3-.1-.7-.2-1-.3.2-.6.5-1.4.5-2.1 0-1.8-1.5-3.5-3.8-3.5z" fill="#111" />);
  }
  if (key === 'YOUTUBE') {
    return box(className, '#FF0000', <path d="M10 8.8v6.4L16.2 12 10 8.8z" fill="#fff" />);
  }
  if (key === 'PINTEREST') {
    return box(className, '#E60023', <path d="M12.1 6.2c-2.7 0-4.6 1.9-4.6 4.4 0 1.7.9 3.1 2.4 3.6.1-.4.3-1.1.3-1.4 0-.3-.2-.8-.2-1.2 0-1.1.8-2.3 2-2.3.9 0 1.5.7 1.5 1.6 0 1-.6 2.4-.9 3.7-.3 1.1.5 1.9 1.6 1.9 1.9 0 3.2-2.4 3.2-5.3 0-2.2-1.5-3.8-4.3-3.8zm-.3 11.3c-.6 0-1.2-.3-1.5-.7l-.6 2.2c-.2.7-.6 1.4-1 1.9 1 .3 2 .5 3.1.5 4.3 0 7.7-3.5 7.7-7.7S16.1 4.8 12 4.8 4.3 8.3 4.3 12.5c0 2.3.9 4.3 2.4 5.7.1-.5.3-1.3.4-1.7-.7-.8-1.1-1.9-1.1-3.1 0-2.8 2.1-5.3 5.8-5.3 3.1 0 5.1 2.2 5.1 4.7 0 3.2-1.6 5.5-3.7 5.5-.7 0-1.4-.4-1.6-.8l-.4 1.6c-.2.6-.5 1.2-.8 1.6z" fill="#fff" />);
  }
  if (key === 'GOOGLE_BUSINESS') {
    return box(className, '#4285F4', <path d="M12 6.2a5.8 5.8 0 00-5.8 5.8c0 4.3 5.8 9.3 5.8 9.3s5.8-5 5.8-9.3A5.8 5.8 0 0012 6.2zm0 7.9a2.1 2.1 0 110-4.2 2.1 2.1 0 010 4.2z" fill="#fff" />);
  }
  if (key === 'LINKEDIN') {
    return box(className, '#0A66C2', <path d="M8.1 9.3H5.8V18h2.3V9.3zM7 5.8A1.3 1.3 0 107 8.4 1.3 1.3 0 007 5.8zM18.2 18h-2.3v-4.3c0-1.1 0-2.4-1.5-2.4s-1.7 1.1-1.7 2.3V18H10.4V9.3h2.2v1.2h.1c.3-.6 1.1-1.3 2.3-1.3 2.5 0 2.9 1.6 2.9 3.7V18z" fill="#fff" />);
  }
  if (key === 'THREADS') {
    return box(className, '#111111', <path d="M12.1 17.6c-2.7 0-4.6-1.8-4.6-4.6 0-2.7 1.8-4.6 4.5-4.6 2.2 0 3.8 1.2 4.2 3.2h-1.8c-.3-1-1.1-1.6-2.4-1.6-1.7 0-2.7 1.2-2.7 3s1.1 3 2.8 3c1.2 0 2.1-.5 2.5-1.4h-2.3v-1.6h4.3v.8c0 2.4-1.8 4.8-4.5 4.8z" fill="#fff" />);
  }
  if (key === 'TELEGRAM') {
    return box(className, '#229ED9', <path d="M17.6 7.2 15.8 16c-.1.6-.5.8-1 .5l-2.8-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.3-.1l-6.6 4.1-2.8-.9c-.6-.2-.6-.6.1-.9l11-4.2c.5-.2.9.1.7.9z" fill="#fff" />);
  }
  return box(className, '#1d8b94', <path d="M8 12h8M14 8l4 4-4 4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />);
}

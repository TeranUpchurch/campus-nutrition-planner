/** Small, consistent line icons for the application. */
function AppIcon({ name, size = 22, className = '' }) {
  const icons = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    dining: <path d="M5 3v7m3-7v7m-6-7v7c0 2 6 2 6 0M5 12v9M17 3c-3 3-3 8 0 9h3V3h-3Zm3 9v9" />,
    log: (
      <>
        <rect x="4" y="5" width="16" height="16" rx="3" />
        <path d="M8 3v4m8-4v4m-4 4v6m-3-3h6" />
      </>
    ),
    schedule: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 4h2" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2c0-4 16-4 16 0v2" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    check: <path d="m5 12 5 5 9-10" />,
    chevronDown: <path d="m6 9 6 6 6-6" />,
    chevronLeft: <path d="m15 6-6 6 6 6" />,
    chevronRight: <path d="m9 6 6 6-6 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    // A camera for barcode scanning (plan task M13).
    camera: (
      <>
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    // A pulse line for activity (plan task M11).
    activity: <path d="M3 12h4l3-7 4 14 3-7h4" />,
    star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </>
    ),
    moon: <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" />,
    monitor: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M12 17v4m-4 0h8" />
      </>
    ),
    apple: (
      <path d="M12 7c-6-5-11 0-8 7 2 6 5 7 8 5 3 2 6 1 8-5 3-7-2-12-8-7Zm0 0V3m0 3c0-3 2-4 5-4 0 3-2 4-5 4Z" />
    ),
    flame: <path d="M13 2c1 6 7 6 7 13a8 8 0 0 1-16 0c0-4 2-7 5-9 0 4 2 5 2 5s4-3 2-9Z" />,
    protein: (
      <>
        <path d="m4 15 7-7a5 5 0 1 1 5 5l-7 7M5 14l5 5" />
        <circle cx="4.5" cy="19.5" r="2.5" />
      </>
    ),
    grain: (
      <path d="M12 21V4m0 6c-5 0-6-3-6-6 4 0 6 2 6 6Zm0 6c-5 0-6-3-6-6 4 0 6 2 6 6Zm0-3c5 0 6-3 6-6-4 0-6 2-6 6Zm0 6c5 0 6-3 6-6-4 0-6 2-6 6Z" />
    ),
    trends: <path d="M3 3v18h18M7 15l4-4 3 3 6-7" />,
    weight: (
      <>
        <rect x="3" y="4" width="18" height="17" rx="4" />
        <path d="M8.5 10a3.5 3.5 0 0 1 7 0M12 10l1.5-2" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
      </>
    ),
    drop: <path d="M12 3S5 11 5 16a7 7 0 0 0 14 0c0-5-7-13-7-13Z" />,
    leaf: (
      <>
        <path d="M20 3C9 2 3 8 5 15c2 7 15 4 15-12Z" />
        <path d="M4 21 16 9" />
      </>
    ),
  }
  return (
    <svg
      className={`app-icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name] || icons.leaf}
    </svg>
  )
}

export default AppIcon

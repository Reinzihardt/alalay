export function Icon({ name, size = 20, className = "" }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    minus: <><path d="M5 12h14"/></>,
    share: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
    qr: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-2M14 18h2v2h-2"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    back: <><path d="M19 12H5m6 6-6-6 6-6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
    camera: <><path d="M3 8a2 2 0 0 1 2-2h3l2-2h4l2 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h4"/></>,
    reset: <><path d="M4 7v5h5M5 12a7 7 0 1 0 2-5"/></>,
    edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></>,
    trash: <><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/></>,
    undo: <><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></>,
    shield: <><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="m9.5 12 1.8 1.8 3.5-3.6"/></>,
    store: <><path d="M4 10h16v10H4z"/><path d="M3 10l1.5-5h15L21 10"/><path d="M9 20v-6h6v6"/></>,
    cash: <><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></>,
    wallet: <><path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v2h-5a2 2 0 0 0 0 4h5v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M16 11h5"/></>,
    pin: <><path d="m12 17 5-5-2-2V5l1-2H8l1 2v5l-2 2z"/><path d="M12 17v5"/></>,
    pinFilled: <><path d="m12 17 5-5-2-2V5l1-2H8l1 2v5l-2 2z" fill="currentColor"/><path d="M12 17v5"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
    logOut: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></>,
    building: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/></>,
    layers: <><path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></>,
    chevronRight: <><path d="m9 6 6 6-6 6"/></>,
    sliders: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></>,
    alert: <><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></>,
    trendUp: <><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></>,
    trendDown: <><path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/></>,
    chart: <><path d="M4 20V4M4 20h16"/><path d="m8 15 3-4 3 2 5-6"/></>,
    star: <><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></>,
    gift: <><rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13"/><path d="M12 8S10.5 3 8 4s-.5 4 4 4zm0 0s1.5-5 4-4 .5 4-4 4z"/></>,
    lock: <><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>,
    flame: <><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.7 1.2 2.7 2.5 3-.5-2.8 0-5.5 0-8z"/></>,
    badge: <><circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7.5 5-2.5 5 2.5-1.5-7.5"/></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {paths[name] ?? paths.receipt}
    </svg>
  );
}

export function CategoryIcon({ category, size = 20, className = "" }) {
  const glyphs = {
    "Beverages": (
      <>
        <path d="M7 8h10l-1 11a1.5 1.5 0 0 1-1.5 1.4h-5A1.5 1.5 0 0 1 8 19z" />
        <path d="M6 8h12" />
        <path d="M12 8V4l3-1" />
      </>
    ),
    "Snacks": (
      <>
        <path d="M7 5h10l-1 14H8z" />
        <path d="M6 5l2-2h8l2 2" />
        <circle cx="12" cy="12" r="2.2" />
      </>
    ),
    "Candies": (
      <>
        <rect x="7" y="8" width="10" height="8" rx="4" />
        <path d="m7 12-3.5-2.5v5zM17 12l3.5-2.5v5z" />
      </>
    ),
    "Instant & canned": (
      <>
        <path d="M4 12h16a8 8 0 0 1-16 0z" />
        <path d="M8 20h8" />
        <path d="M9 6c0 1.2 1 1.8 0 3M12 5c0 1.2 1 1.8 0 3M15 6c0 1.2 1 1.8 0 3" />
      </>
    ),
    "Staples": (
      <>
        <path d="M6 10h12v7a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" />
        <path d="M4 10h16" />
        <path d="M10 10V7a2 2 0 0 1 4 0v3" />
      </>
    ),
    "Personal care": (
      <>
        <path d="M12 3.5C9 7.5 6.5 10.6 6.5 14a5.5 5.5 0 0 0 11 0c0-3.4-2.5-6.5-5.5-10.5z" />
        <path d="M10 14.5a2 2 0 0 0 2 2" />
      </>
    ),
    "Household": (
      <>
        <path d="m4 11 8-6 8 6" />
        <path d="M6 10v9h12v-9" />
        <path d="M12 13v3M10.5 14.5h3" />
      </>
    ),
    "Load & services": (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M11 17.5h2" />
        <path d="m12.5 7.5-2 3.5h3l-2 3.5" />
      </>
    ),
    "Others": (
      <>
        <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z" />
        <path d="M4 8.5 12 13l8-4.5M12 13v7" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {glyphs[category] ?? glyphs.Others}
    </svg>
  );
}

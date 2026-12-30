import React from 'react';

export interface IconProps {
  className?: string;
  style?: React.CSSProperties;
}

const base = (p: IconProps, d: React.ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={p.className || 'h-4 w-4'}
    style={p.style}
    aria-hidden="true"
  >
    {d}
  </svg>
);

export const IconHome = (p: IconProps) =>
  base(p, <>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 9.8V19.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.8" />
    <path d="M10 20.5v-5.5h4v5.5" />
  </>);

export const IconArchive = (p: IconProps) =>
  base(p, <>
    <rect x="3" y="4" width="18" height="4.5" rx="1" />
    <path d="M4.5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V8.5" />
    <path d="M9.5 12.5h5" />
    <path d="M9 16h6" />
  </>);

export const IconScholars = (p: IconProps) =>
  base(p, <>
    <path d="M2.5 9.5 12 4.5l9.5 5L12 14.5 2.5 9.5Z" />
    <path d="M6.5 11.8V16c0 1.8 2.5 3.2 5.5 3.2s5.5-1.4 5.5-3.2v-4.2" />
    <path d="M21.5 9.5v6" />
  </>);

export const IconCalendar = (p: IconProps) =>
  base(p, <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    <circle cx="8.5" cy="14" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="14" r="1" fill="currentColor" stroke="none" />
  </>);

export const IconJournal = (p: IconProps) =>
  base(p, <>
    <path d="M4 5.5C7 4.2 9.5 4.6 12 6c2.5-1.4 5-1.8 8-.5V19c-3-1.2-5.5-.8-8 .6-2.5-1.4-5-1.8-8-.6V5.5Z" />
    <path d="M12 6v13.6" />
    <path d="M6.5 9.5h3M6.5 12.5h3M14.5 9.5h3M14.5 12.5h3" />
  </>);

export const IconCompass = (p: IconProps) =>
  base(p, <>
    <circle cx="12" cy="12" r="9" />
    <path d="M15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6l5.2-2.4Z" />
  </>);

export const IconQuill = (p: IconProps) =>
  base(p, <>
    <path d="M20 4c-5.5 0-10.5 3.5-12.5 9.5L6 20l6.5-1.5C18.5 16.5 20 11 20 4Z" />
    <path d="M6 20l8.5-8.5" />
  </>);

export const IconSearch = (p: IconProps) =>
  base(p, <>
    <circle cx="11" cy="11" r="6.8" />
    <path d="m20 20-3.9-3.9" />
  </>);

export const IconSun = (p: IconProps) =>
  base(p, <>
    <circle cx="12" cy="12" r="3.8" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
  </>);

export const IconMoon = (p: IconProps) =>
  base(p, <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z" />);

export const IconArrowRight = (p: IconProps) =>
  base(p, <path d="M4.5 12h15m-5.5-5.5L19.5 12 14 17.5" />);

export const IconArrowLeft = (p: IconProps) =>
  base(p, <path d="M19.5 12h-15M10 6.5 4.5 12l5.5 5.5" />);

export const IconDownload = (p: IconProps) =>
  base(p, <>
    <path d="M12 4v11.5M7.5 11l4.5 4.5 4.5-4.5" />
    <path d="M4 17.5v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
  </>);

export const IconUpload = (p: IconProps) =>
  base(p, <>
    <path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5" />
    <path d="M4 17.5v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
  </>);

export const IconExternal = (p: IconProps) =>
  base(p, <>
    <path d="M14 4.5h5.5V10M19.5 4.5 10 14" />
    <path d="M18 13.5v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6h5" />
  </>);

export const IconCopy = (p: IconProps) =>
  base(p, <>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  </>);

export const IconCheck = (p: IconProps) =>
  base(p, <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />);

export const IconFile = (p: IconProps) =>
  base(p, <>
    <path d="M7 3h7l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19.5v-15A1.5 1.5 0 0 1 7 3Z" />
    <path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5" />
  </>);

export const IconMail = (p: IconProps) =>
  base(p, <>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="m4.5 7 7.5 5.5L19.5 7" />
  </>);

export const IconPin = (p: IconProps) =>
  base(p, <>
    <path d="M12 21s-6.5-5.6-6.5-10.8a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Z" />
    <circle cx="12" cy="10.2" r="2.2" />
  </>);

export const IconLayers = (p: IconProps) =>
  base(p, <>
    <path d="M12 3 2.5 8 12 13l9.5-5L12 3Z" />
    <path d="m2.5 12.5 9.5 5 9.5-5" />
    <path d="m2.5 17 9.5 5 9.5-5" />
  </>);

export const IconShield = (p: IconProps) =>
  base(p, <>
    <path d="M12 3c3.2 2.2 6.4 2.2 7.5 2.2v6.3c0 5-3.2 8-7.5 9.5-4.3-1.5-7.5-4.5-7.5-9.5V5.2C5.6 5.2 8.8 5.2 12 3Z" />
    <path d="m9 12 2.1 2.2 4.2-4.4" />
  </>);

export const IconPrism = (p: IconProps) =>
  base(p, <>
    <path d="M12 3.5 20.5 18.5h-17L12 3.5Z" />
    <path d="M12 3.5v15M7.5 18.5 12 11l4.5 7.5" />
  </>);

export const IconGithub = (p: IconProps) =>
  base(p, <path d="M9 19c-4.5 1.4-4.5-2.5-6-3m12 6v-3.5a3.1 3.1 0 0 0-.9-2.4c3-.3 6.2-1.5 6.2-6.7A5.2 5.2 0 0 0 19 6.2a4.8 4.8 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.3 12.3 0 0 0-6.6 0C6.2 2.4 5.1 2.7 5.1 2.7a4.8 4.8 0 0 0-.1 3.5 5.2 5.2 0 0 0-1.3 3.6c0 5.2 3.2 6.4 6.2 6.7a3.1 3.1 0 0 0-.9 2.4V22" />);

export const IconX = (p: IconProps) =>
  base(p, <path d="M6 6l12 12M18 6 6 18" />);

export const IconMenu = (p: IconProps) =>
  base(p, <path d="M4 7h16M4 12h16M4 17h16" />);

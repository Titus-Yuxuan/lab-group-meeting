import React from 'react';

/**
 * 暖纸白学术期刊风 · 光学折射氛围背景
 * 为 WebGL2 液态玻璃组件提供温和、有明暗和色彩层次的“可折射画布”：
 * - 浅色：宣纸暖白 #F3EFE6 基底 + 墨藏蓝、赭金、苔绿、淡陶土柔光丝带 + 精细纸纹与学术经纬细线
 * - 深色：暖炭墨 #181613 基底 + 深琥珀金、雾钢蓝、古松绿微光层次
 */
export function WarmAcademicBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ backgroundColor: 'var(--bg-page)' }}
    >
      {/* Painterly Warm Wash Layer */}
      <div
        className="absolute inset-0 opacity-100 dark:opacity-0 transition-opacity duration-500"
        style={{
          background: [
            'radial-gradient(ellipse 72% 52% at 14% 8%, rgba(30, 50, 70, 0.14), transparent 62%)',
            'radial-gradient(ellipse 58% 48% at 86% 12%, rgba(166, 124, 82, 0.24), transparent 58%)',
            'radial-gradient(ellipse 68% 55% at 78% 88%, rgba(46, 94, 136, 0.16), transparent 60%)',
            'radial-gradient(ellipse 52% 46% at 16% 84%, rgba(198, 89, 17, 0.12), transparent 60%)',
            'radial-gradient(ellipse 46% 42% at 52% 46%, rgba(46, 125, 50, 0.09), transparent 65%)',
            'linear-gradient(155deg, #F6F2E9 0%, #EFE9DC 50%, #E9E0CE 100%)',
          ].join(','),
        }}
      />

      {/* Dark Warm Charcoal Wash Layer */}
      <div
        className="absolute inset-0 opacity-0 dark:opacity-100 transition-opacity duration-500"
        style={{
          background: [
            'radial-gradient(ellipse 70% 52% at 16% 8%, rgba(46, 94, 136, 0.34), transparent 62%)',
            'radial-gradient(ellipse 58% 48% at 86% 14%, rgba(201, 160, 114, 0.22), transparent 58%)',
            'radial-gradient(ellipse 66% 56% at 78% 90%, rgba(46, 125, 50, 0.14), transparent 62%)',
            'radial-gradient(ellipse 54% 46% at 12% 84%, rgba(198, 89, 17, 0.15), transparent 62%)',
            'linear-gradient(155deg, #161411 0%, #1C1915 52%, #221D17 100%)',
          ].join(','),
        }}
      />

      {/* Architectural Editorial Ribbons (gives clear WebGL2 glass unmistakable curved bending!) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.42] dark:opacity-[0.18]"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="ribbon-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A67C52" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#D7B58C" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#C65911" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="ribbon-ink" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E3246" stopOpacity="0.34" />
            <stop offset="52%" stopColor="#2E5E88" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2E7D32" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="ribbon-arc" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A67C52" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#1F4363" stopOpacity="0.18" />
          </linearGradient>
          <pattern id="acad-grid" width="72" height="72" patternUnits="userSpaceOnUse">
            <path
              d="M 72 0 L 0 0 0 72"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              className="text-[#A67C52]/20 dark:text-[#C9A072]/15"
            />
          </pattern>
        </defs>

        {/* Fine manuscript coordinate grid */}
        <rect width="1440" height="900" fill="url(#acad-grid)" />

        {/* Flowing ink-navy sweeping band */}
        <path
          d="M-80 210 C 260 60, 560 320, 960 150 C 1180 56, 1340 120, 1520 70 L 1520 260 C 1280 340, 1020 210, 740 360 C 440 520, 180 340, -80 410 Z"
          fill="url(#ribbon-ink)"
        />

        {/* Warm ochre-gold diagonal silk sweep */}
        <path
          d="M-60 620 C 240 490, 520 720, 860 540 C 1140 392, 1320 480, 1520 390 L 1520 560 C 1290 660, 1080 560, 820 690 C 500 850, 200 680, -60 760 Z"
          fill="url(#ribbon-gold)"
        />

        {/* Subtle geometric astrolabe circles — academic print motif */}
        <circle cx="1180" cy="210" r="240" fill="none" stroke="url(#ribbon-arc)" strokeWidth="1.2" />
        <circle cx="1180" cy="210" r="185" fill="none" stroke="#A67C52" strokeOpacity="0.24" strokeWidth="0.8" strokeDasharray="4 6" />
        <circle cx="240" cy="700" r="210" fill="none" stroke="url(#ribbon-arc)" strokeWidth="1.1" />
        <circle cx="240" cy="700" r="145" fill="none" stroke="#1E3246" strokeOpacity="0.16" strokeWidth="0.8" strokeDasharray="3 7" />

        {/* Subtle corner hairlines */}
        <line x1="72" y1="0" x2="72" y2="900" stroke="#A67C52" strokeOpacity="0.14" strokeWidth="0.7" />
        <line x1="1368" y1="0" x2="1368" y2="900" stroke="#A67C52" strokeOpacity="0.14" strokeWidth="0.7" />
      </svg>

      {/* Tactile Fine Cotton Paper Grain */}
      <div
        className="absolute inset-0 opacity-[0.04] dark:opacity-[0.05]"
        style={{
          backgroundImage: 'radial-gradient(rgba(34, 31, 27, 0.75) 0.5px, transparent 0.5px)',
          backgroundSize: '3px 3px',
        }}
      />
    </div>
  );
}

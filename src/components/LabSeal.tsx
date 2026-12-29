import React from 'react';

/**
 * 全新设计：学术藏书印 / 浑天仪棱镜徽章（Lab Seal Emblem）
 * 以暖调墨藏蓝 #1E3246 与典雅赭金 #A67C52 构成方形切角印章、双环经纬与翻阅书页中轴。
 */
export function LabSeal({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="seal-frame" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3246" />
          <stop offset="100%" stopColor="#2E5E88" />
        </linearGradient>
        <linearGradient id="seal-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D7B58C" />
          <stop offset="55%" stopColor="#A67C52" />
          <stop offset="100%" stopColor="#865E38" />
        </linearGradient>
      </defs>
      {/* Scholar's beveled square seal */}
      <rect x="2" y="2" width="36" height="36" rx="9" fill="url(#seal-frame)" />
      <rect
        x="4.5"
        y="4.5"
        width="31"
        height="31"
        rx="7"
        stroke="url(#seal-gold)"
        strokeWidth="1.2"
        strokeOpacity="0.9"
      />
      {/* Open folio / monograph wings */}
      <path
        d="M11 26.5c3.2-1.8 6-1.8 9 0 3-1.8 5.8-1.8 9 0v-11c-3-1.6-6-1.6-9 0-3-1.6-6-1.6-9 0v11Z"
        stroke="#FCF9F2"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Spine axis */}
      <path d="M20 15.5v11" stroke="url(#seal-gold)" strokeWidth="1.5" strokeLinecap="round" />
      {/* Astrolabe spark above folio */}
      <path
        d="M20 8.5l1.1 2.4 2.4 1.1-2.4 1.1L20 15.5l-1.1-2.4L16.5 12l2.4-1.1L20 8.5Z"
        fill="url(#seal-gold)"
      />
    </svg>
  );
}

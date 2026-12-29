<script setup lang="ts">
import waveUrl from './wave.jpg';
</script>

<template>
  <div class="lg-bd-root" aria-hidden="true">
    <div class="lg-bd-wave" :style="{ backgroundImage: `url(${waveUrl})` }" />
    <div class="lg-bd-orb lg-bd-orb-1" />
    <div class="lg-bd-orb lg-bd-orb-2" />
    <div class="lg-bd-orb lg-bd-orb-3" />
    <div class="lg-bd-orb lg-bd-orb-4" />
    <div class="lg-bd-grain" />
  </div>
</template>

<style>
.lg-bd-root {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  transition: background 0.35s ease;
  background:
    radial-gradient(ellipse 90% 60% at 15% 0%, rgba(125, 211, 252, 0.55), transparent 60%),
    radial-gradient(ellipse 70% 65% at 88% 12%, rgba(167, 139, 250, 0.42), transparent 58%),
    radial-gradient(ellipse 80% 70% at 75% 92%, rgba(56, 189, 248, 0.36), transparent 60%),
    radial-gradient(ellipse 70% 55% at 12% 85%, rgba(110, 231, 183, 0.28), transparent 62%),
    linear-gradient(160deg, #eff5fc 0%, #e6edf8 48%, #ede9fe 100%);
}

html.dark .lg-bd-root {
  background:
    radial-gradient(ellipse 85% 60% at 16% 0%, rgba(14, 165, 233, 0.36), transparent 58%),
    radial-gradient(ellipse 75% 65% at 85% 14%, rgba(124, 58, 237, 0.36), transparent 56%),
    radial-gradient(ellipse 85% 70% at 78% 92%, rgba(6, 182, 212, 0.24), transparent 58%),
    radial-gradient(ellipse 70% 55% at 8% 82%, rgba(59, 130, 246, 0.26), transparent 60%),
    linear-gradient(160deg, #040712 0%, #091026 52%, #110c2a 100%);
}

.lg-bd-wave {
  position: absolute;
  inset: -6%;
  background-size: cover;
  background-position: center;
  opacity: 0.22;
  filter: saturate(1.25) contrast(1.04) blur(1px);
  transform: scale(1.04);
  transition: opacity 0.35s ease, filter 0.35s ease;
}

html.dark .lg-bd-wave {
  opacity: 0.16;
  filter: saturate(1.35) brightness(0.6) hue-rotate(12deg) blur(2px);
}

.lg-bd-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(72px);
  will-change: transform;
}

.lg-bd-orb-1 {
  width: 520px;
  height: 520px;
  top: -120px;
  left: -90px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.62), rgba(59, 130, 246, 0.18) 60%, transparent);
  animation: lg-bd-drift-a 24s ease-in-out infinite alternate;
}

.lg-bd-orb-2 {
  width: 480px;
  height: 480px;
  top: 6%;
  right: -120px;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.48), rgba(99, 102, 241, 0.16) 62%, transparent);
  animation: lg-bd-drift-b 28s ease-in-out infinite alternate;
}

.lg-bd-orb-3 {
  width: 440px;
  height: 440px;
  bottom: -110px;
  left: 28%;
  background: radial-gradient(circle, rgba(45, 212, 191, 0.42), rgba(14, 165, 233, 0.14) 62%, transparent);
  animation: lg-bd-drift-a 32s ease-in-out infinite alternate-reverse;
}

.lg-bd-orb-4 {
  width: 360px;
  height: 360px;
  top: 44%;
  right: 18%;
  background: radial-gradient(circle, rgba(251, 146, 60, 0.24), rgba(244, 114, 182, 0.12) 60%, transparent);
  animation: lg-bd-drift-b 22s ease-in-out infinite alternate-reverse;
}

html.dark .lg-bd-orb-1 {
  background: radial-gradient(circle, rgba(56, 189, 248, 0.36), rgba(37, 99, 235, 0.12) 62%, transparent);
}

html.dark .lg-bd-orb-2 {
  background: radial-gradient(circle, rgba(139, 92, 246, 0.38), rgba(79, 70, 229, 0.12) 62%, transparent);
}

html.dark .lg-bd-orb-3 {
  background: radial-gradient(circle, rgba(20, 184, 166, 0.28), rgba(6, 182, 212, 0.08) 62%, transparent);
}

html.dark .lg-bd-orb-4 {
  background: radial-gradient(circle, rgba(236, 72, 153, 0.22), rgba(99, 102, 241, 0.08) 62%, transparent);
}

.lg-bd-grain {
  position: absolute;
  inset: 0;
  opacity: 0.035;
  background-image: radial-gradient(rgba(15, 23, 42, 0.65) 0.5px, transparent 0.5px);
  background-size: 4px 4px;
}

html.dark .lg-bd-grain {
  opacity: 0.05;
  background-image: radial-gradient(rgba(255, 255, 255, 0.45) 0.5px, transparent 0.5px);
}

@keyframes lg-bd-drift-a {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  100% { transform: translate3d(48px, 34px, 0) scale(1.08); }
}

@keyframes lg-bd-drift-b {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  100% { transform: translate3d(-44px, 28px, 0) scale(1.06); }
}
</style>

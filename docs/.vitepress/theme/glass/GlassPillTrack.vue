<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { createTabBarMotion } from './liquid-glass-ui/glass-tab-bar-motion';

export interface TrackItem {
  value: string;
  label: string;
  href?: string;
  badge?: string | number;
}

const props = withDefaults(
  defineProps<{
    items: TrackItem[];
    modelValue: string;
    size?: 'sm' | 'md';
    ariaLabel?: string;
    fullWidth?: boolean;
  }>(),
  {
    size: 'md',
    ariaLabel: 'Options',
    fullWidth: false,
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'select', item: TrackItem): void;
}>();

const trackRef = ref<HTMLElement | null>(null);
let motion: ReturnType<typeof createTabBarMotion> | undefined;
let raf = 0;
let last = 0;
let activeIdx = -1;
let pointerId: number | null = null;
let ro: ResizeObserver | null = null;

function prefersReduced() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getButtons(): HTMLElement[] {
  if (!trackRef.value) return [];
  return Array.from(trackRef.value.querySelectorAll<HTMLElement>('.lg-track-item'));
}

function applyLensStyle(lens: { x: number; w: number; grow: number; sy: number }) {
  const el = trackRef.value;
  if (!el) return;
  el.style.setProperty('--lens-left', `${(lens.x - lens.w / 2).toFixed(2)}px`);
  el.style.setProperty('--lens-width', `${Math.max(12, lens.w).toFixed(2)}px`);
  el.style.setProperty('--lens-grow', `${(lens.grow * 0.45).toFixed(2)}px`);
  el.style.setProperty('--lens-stretch', `${lens.sy.toFixed(4)}`);
}

function draw(now: number) {
  raf = 0;
  if (!motion) return;
  const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.04);
  last = now;
  const { lens, moving } = motion.step(dt);
  applyLensStyle(lens);
  if (moving && !prefersReduced()) {
    raf = requestAnimationFrame(draw);
  }
}

function play() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(draw);
}

function sync(instant = false) {
  const el = trackRef.value;
  if (!el) return;
  const btns = getButtons();
  const next = props.items.findIndex((i) => i.value === props.modelValue);
  if (next < 0 || !btns.length || !el.offsetWidth) {
    el.removeAttribute('data-lens');
    activeIdx = -1;
    return;
  }

  const size = {
    w: el.clientWidth,
    h: el.clientHeight,
    slots: btns.map((b) => ({ x: b.offsetLeft + b.offsetWidth / 2, w: b.offsetWidth })),
  };

  if (!motion || activeIdx < 0 || instant || prefersReduced()) {
    motion = createTabBarMotion(size, next);
    const { lens } = motion.step(0.016);
    applyLensStyle(lens);
  } else {
    motion.layout(size);
    motion.select(next);
    play();
  }

  activeIdx = next;
  el.setAttribute('data-lens', '');
}

function localPoint(e: PointerEvent) {
  const el = trackRef.value!;
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left - el.clientLeft, y: e.clientY - r.top };
}

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0 || !e.isPrimary || prefersReduced() || !motion || !trackRef.value) return;
  if (motion.press(localPoint(e))) {
    pointerId = e.pointerId;
    play();
  }
}

function onPointerMove(e: PointerEvent) {
  if (pointerId !== e.pointerId || !motion) return;
  motion.move(localPoint(e));
  play();
}

function onPointerUp(e: PointerEvent) {
  if (pointerId !== e.pointerId || !motion) return;
  pointerId = null;
  const choose = e.type !== 'pointercancel';
  const picked = motion.release(choose);
  if (choose && picked >= 0 && picked < props.items.length) {
    const item = props.items[picked];
    if (item && item.value !== props.modelValue) {
      emit('update:modelValue', item.value);
      emit('select', item);
    }
  }
  play();
}

function onItemClick(item: TrackItem) {
  if (item.value !== props.modelValue) {
    emit('update:modelValue', item.value);
  }
  emit('select', item);
}

watch(
  () => [props.modelValue, props.items.map((i) => `${i.value}:${i.label}`).join('|')],
  async () => {
    await nextTick();
    sync(false);
  },
);

onMounted(async () => {
  await nextTick();
  sync(true);
  if (trackRef.value && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => sync(true));
    ro.observe(trackRef.value);
  }
});

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf);
  ro?.disconnect();
});
</script>

<template>
  <div
    ref="trackRef"
    class="lg-track lg-rim lg-refract-pill"
    :class="[`lg-track-${size}`, { 'lg-track-full': fullWidth }]"
    role="tablist"
    :aria-label="ariaLabel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <span class="lg-track-lens" aria-hidden="true" />
    <component
      :is="item.href ? 'a' : 'button'"
      v-for="item in items"
      :key="item.value"
      :href="item.href || undefined"
      :type="item.href ? undefined : 'button'"
      role="tab"
      :aria-selected="item.value === modelValue"
      class="lg-track-item"
      :class="{ active: item.value === modelValue }"
      @click="onItemClick(item)"
    >
      <span class="lg-track-label">{{ item.label }}</span>
      <span v-if="item.badge !== undefined && item.badge !== ''" class="lg-track-badge">
        {{ item.badge }}
      </span>
    </component>
  </div>
</template>

<style scoped>
.lg-track {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 4px;
  gap: 2px;
  border-radius: var(--lg-r-pill);
  background: var(--lg-glass-bg-dock);
  -webkit-backdrop-filter: blur(22px) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  backdrop-filter: blur(22px) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  box-shadow: var(--lg-shadow-sm), var(--lg-bevel-dock);
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}

.lg-track::-webkit-scrollbar {
  display: none;
}

.lg-track-full {
  display: flex;
  width: 100%;
}

.lg-track-full .lg-track-item {
  flex: 1;
}

.lg-track-lens {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: var(--lens-left, 4px);
  width: var(--lens-width, 0px);
  border-radius: var(--lg-r-pill);
  background: var(--lg-glass-lens);
  box-shadow:
    0 3px 12px rgba(15, 23, 42, 0.10),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92),
    inset 0 -1px 0 rgba(15, 23, 42, 0.05);
  transform-origin: center;
  transform: scaleY(calc(var(--lens-stretch, 1))) translateZ(0);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
  z-index: 1;
}

:global(.dark) .lg-track-lens {
  box-shadow:
    0 4px 16px rgba(0, 0, 0, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.32),
    inset 0 0 14px rgba(90, 200, 250, 0.16);
}

.lg-track[data-lens] .lg-track-lens {
  opacity: 1;
}

.lg-track-item {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--lg-ink-2);
  font-family: var(--lg-font);
  font-weight: 560;
  white-space: nowrap;
  border-radius: var(--lg-r-pill);
  cursor: pointer;
  text-decoration: none;
  transition: color 0.18s ease, transform 0.15s ease;
}

.lg-track-md .lg-track-item {
  height: 34px;
  padding: 0 14px;
  font-size: 13.5px;
}

.lg-track-sm .lg-track-item {
  height: 28px;
  padding: 0 11px;
  font-size: 12.5px;
}

.lg-track-item:hover {
  color: var(--lg-ink);
}

.lg-track-item.active {
  color: var(--lg-ink);
  font-weight: 650;
}

.lg-track-badge {
  font-size: 11px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--lg-glass-tint);
  color: var(--lg-ink-3);
  font-variant-numeric: tabular-nums;
}

.lg-track-item.active .lg-track-badge {
  color: var(--lg-accent);
}
</style>

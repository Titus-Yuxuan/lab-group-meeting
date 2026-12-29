<script setup lang="ts">
import { ref, computed } from 'vue';

const props = withDefaults(
  defineProps<{
    tag?: string;
    variant?: 'hero' | 'card' | 'subtle' | 'strong' | 'pill';
    interactive?: boolean;
    elastic?: boolean;
    refract?: boolean;
  }>(),
  {
    tag: 'div',
    variant: 'card',
    interactive: false,
    elastic: false,
    refract: false,
  },
);

const mx = ref('50%');
const my = ref('0%');
const hovered = ref(false);
const pressed = ref(false);
const tiltX = ref(0);
const tiltY = ref(0);

function onPointerMove(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / Math.max(1, r.width);
  const y = (e.clientY - r.top) / Math.max(1, r.height);
  mx.value = `${(x * 100).toFixed(1)}%`;
  my.value = `${(y * 100).toFixed(1)}%`;
  if (props.elastic) {
    tiltX.value = (0.5 - y) * 3.6;
    tiltY.value = (x - 0.5) * 3.6;
  }
}

function onPointerEnter() {
  hovered.value = true;
}

function onPointerLeave() {
  hovered.value = false;
  pressed.value = false;
  tiltX.value = 0;
  tiltY.value = 0;
}

const dynamicStyle = computed(() => {
  const style: Record<string, string> = {
    '--lg-mx': mx.value,
    '--lg-my': my.value,
  };
  if (props.elastic && (hovered.value || pressed.value)) {
    const scale = pressed.value ? 0.985 : 1.008;
    style.transform = `perspective(900px) rotateX(${tiltX.value.toFixed(2)}deg) rotateY(${tiltY.value.toFixed(2)}deg) scale(${scale})`;
  }
  return style;
});
</script>

<template>
  <component
    :is="tag"
    class="lg-surface lg-rim"
    :class="[
      `lg-v-${variant}`,
      {
        'is-interactive': interactive,
        'is-hovered': hovered,
        'is-pressed': pressed,
        'lg-refract-panel': refract && variant !== 'pill',
        'lg-refract-pill': refract && variant === 'pill',
      },
    ]"
    :style="dynamicStyle"
    @pointermove="interactive || elastic ? onPointerMove($event) : undefined"
    @pointerenter="interactive || elastic ? onPointerEnter() : undefined"
    @pointerleave="interactive || elastic ? onPointerLeave() : undefined"
    @pointerdown="interactive ? (pressed = true) : undefined"
    @pointerup="interactive ? (pressed = false) : undefined"
  >
    <span v-if="interactive || elastic" class="lg-glare" aria-hidden="true" />
    <span class="lg-surface-inner">
      <slot />
    </span>
  </component>
</template>

<style scoped>
.lg-surface {
  position: relative;
  display: block;
  overflow: hidden;
  border-radius: var(--lg-r-md);
  background: var(--lg-glass-bg);
  -webkit-backdrop-filter: blur(var(--lg-blur)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  backdrop-filter: blur(var(--lg-blur)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  box-shadow: var(--lg-shadow-md), var(--lg-bevel);
  transition:
    transform 0.42s cubic-bezier(0.22, 1.35, 0.36, 1),
    background-color 0.22s ease,
    box-shadow 0.25s ease;
  text-decoration: none;
  color: inherit;
}

.lg-v-hero {
  border-radius: var(--lg-r-lg);
  background: var(--lg-glass-bg-strong);
  -webkit-backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  box-shadow: var(--lg-shadow-lg), var(--lg-bevel);
}

.lg-v-strong {
  border-radius: var(--lg-r-lg);
  background: var(--lg-glass-bg-strong);
  -webkit-backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  box-shadow: var(--lg-shadow-lg), var(--lg-bevel);
}

.lg-v-subtle {
  border-radius: var(--lg-r-md);
  background: var(--lg-glass-bg-subtle);
  box-shadow: var(--lg-shadow-sm), var(--lg-bevel);
}

.lg-v-pill {
  border-radius: var(--lg-r-pill);
  background: var(--lg-glass-bg-dock);
  -webkit-backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  backdrop-filter: blur(var(--lg-blur-heavy)) saturate(var(--lg-sat)) brightness(var(--lg-bright));
  box-shadow: var(--lg-shadow-md), var(--lg-bevel-dock);
}

.lg-surface.is-interactive {
  cursor: pointer;
}

.lg-surface.is-interactive:hover {
  background: var(--lg-glass-hover);
  box-shadow: var(--lg-shadow-lg), var(--lg-bevel);
  transform: translateY(-2px);
}

.lg-surface.is-interactive:active {
  transform: translateY(0) scale(0.985);
  transition-duration: 0.1s;
}

.lg-glare {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(
    280px circle at var(--lg-mx, 50%) var(--lg-my, 0%),
    var(--lg-caustic) 0%,
    transparent 65%
  );
  transition: opacity 0.28s ease;
  z-index: 1;
}

.lg-surface.is-hovered .lg-glare {
  opacity: 0.85;
}

.lg-surface-inner {
  position: relative;
  z-index: 3;
  display: block;
  height: 100%;
}
</style>

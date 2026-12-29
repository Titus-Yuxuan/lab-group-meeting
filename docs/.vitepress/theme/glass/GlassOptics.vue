<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ShaderDisplacementGenerator, fragmentShaders } from './liquid-glass-react/shader-utils';

// Dual displacement maps adapted from rdev/liquid-glass-react (MIT):
// - pillMap: stronger curved lens bevel + chromatic dispersion for nav/tab capsules
// - panelMap: gentler broad optical curve so reading content stays crystal clear
const pillMap = ref('');
const panelMap = ref('');

onMounted(() => {
  const isChromium = /Chrome|Chromium|Edg/.test(navigator.userAgent);
  const supportsFilter =
    typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#lg-refract-pill)');

  if (!isChromium || !supportsFilter) return;

  try {
    const pillShader = new ShaderDisplacementGenerator({
      width: 320,
      height: 96,
      fragment: fragmentShaders.liquidGlass,
    });
    pillMap.value = pillShader.updateShader();
    pillShader.destroy();

    const panelShader = new ShaderDisplacementGenerator({
      width: 280,
      height: 180,
      fragment: fragmentShaders.liquidGlass,
    });
    panelMap.value = panelShader.updateShader();
    panelShader.destroy();

    document.documentElement.classList.add('lg-refract-ok');
  } catch {
    // Gracefully keep multi-layer frosted glass if canvas is unavailable
  }
});
</script>

<template>
  <svg
    width="0"
    height="0"
    aria-hidden="true"
    focusable="false"
    style="position: fixed; width: 0; height: 0; pointer-events: none; overflow: hidden"
  >
    <defs>
      <filter
        v-if="pillMap"
        id="lg-refract-pill"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        color-interpolation-filters="sRGB"
      >
        <feImage :href="pillMap" width="100%" height="100%" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="24" xChannelSelector="R" yChannelSelector="B" result="rRaw" />
        <feColorMatrix in="rRaw" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="20" xChannelSelector="R" yChannelSelector="B" result="gRaw" />
        <feColorMatrix in="gRaw" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="16" xChannelSelector="R" yChannelSelector="B" result="bRaw" />
        <feColorMatrix in="bRaw" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feBlend in="g" in2="b" mode="screen" result="gb" />
        <feBlend in="r" in2="gb" mode="screen" />
      </filter>

      <filter
        v-if="panelMap"
        id="lg-refract-panel"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        color-interpolation-filters="sRGB"
      >
        <feImage :href="panelMap" width="100%" height="100%" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="12" xChannelSelector="R" yChannelSelector="B" result="rRaw" />
        <feColorMatrix in="rRaw" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="10" xChannelSelector="R" yChannelSelector="B" result="gRaw" />
        <feColorMatrix in="gRaw" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="8" xChannelSelector="R" yChannelSelector="B" result="bRaw" />
        <feColorMatrix in="bRaw" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feBlend in="g" in2="b" mode="screen" result="gb" />
        <feBlend in="r" in2="gb" mode="screen" />
      </filter>
    </defs>
  </svg>
</template>

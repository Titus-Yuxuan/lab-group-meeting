<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { useData, useRoute, useRouter, withBase, Content } from 'vitepress';
import GlassBackdrop from './GlassBackdrop.vue';
import GlassOptics from './GlassOptics.vue';
import GlassPillTrack, { type TrackItem } from './GlassPillTrack.vue';
import GlassIcon from './GlassIcon.vue';
import GlassSearchModal from './GlassSearchModal.vue';
import Mark from './Mark.vue';
import PrivateBadge from '../components/PrivateBadge.vue';
import siteConfig from '../../../../site.config.mjs';

const { lang, isDark, frontmatter } = useData();
const route = useRoute();
const router = useRouter();

const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));
const isCustomPage = computed(() => frontmatter.value.layout === 'page');
const isGuidePage = computed(() => /\/guide(\/|$)/.test(route.path));
const isPrivate = computed(() => Boolean(siteConfig.privateMode));

const searchOpen = ref(false);
const mobileSheetOpen = ref(false);
const scrolled = ref(false);

const navItems = computed<TrackItem[]>(() => [
  { value: 'home', label: isEn.value ? 'Home' : '首页', href: withBase(`${prefix.value}/`) },
  { value: 'reports', label: isEn.value ? 'Reports' : '归档', href: withBase(`${prefix.value}/reports/`) },
  { value: 'members', label: isEn.value ? 'Members' : '成员', href: withBase(`${prefix.value}/members/`) },
  { value: 'schedule', label: isEn.value ? 'Schedule' : '日程', href: withBase(`${prefix.value}/schedule`) },
  { value: 'publications', label: isEn.value ? 'Papers' : '成果', href: withBase(`${prefix.value}/publications`) },
  { value: 'resources', label: isEn.value ? 'Links' : '资源', href: withBase(`${prefix.value}/resources`) },
  { value: 'guide', label: isEn.value ? 'Submit' : '指南', href: withBase(`${prefix.value}/guide/`) },
]);

const mobilePrimaryItems = computed<TrackItem[]>(() => [
  { value: 'home', label: isEn.value ? 'Home' : '首页', href: withBase(`${prefix.value}/`) },
  { value: 'reports', label: isEn.value ? 'Reports' : '归档', href: withBase(`${prefix.value}/reports/`) },
  { value: 'members', label: isEn.value ? 'Members' : '成员', href: withBase(`${prefix.value}/members/`) },
  { value: 'schedule', label: isEn.value ? 'Schedule' : '日程', href: withBase(`${prefix.value}/schedule`) },
]);

const activeNav = computed(() => {
  const basePath = (siteConfig.base || '/').replace(/\/$/, '');
  let p = route.path;
  if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length);
  p = p.replace(/^\/en(?=\/|$)/, '') || '/';
  if (p.startsWith('/reports')) return 'reports';
  if (p.startsWith('/members')) return 'members';
  if (p.startsWith('/schedule')) return 'schedule';
  if (p.startsWith('/publications')) return 'publications';
  if (p.startsWith('/resources')) return 'resources';
  if (p.startsWith('/guide')) return 'guide';
  return 'home';
});

const guideTabs = computed<TrackItem[]>(() => [
  { value: 'guide-index', label: isEn.value ? 'How to Submit' : '保姆级提交流程', href: withBase(`${prefix.value}/guide/`) },
  { value: 'guide-templates', label: isEn.value ? 'Naming & Templates' : '目录规范与模板', href: withBase(`${prefix.value}/guide/templates`) },
]);

const activeGuideTab = computed(() =>
  route.path.includes('templates') ? 'guide-templates' : 'guide-index',
);

const switchedLocaleUrl = computed(() => {
  const basePath = (siteConfig.base || '/').replace(/\/$/, '');
  let p = route.path;
  if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length) || '/';
  if (isEn.value) {
    const zh = p.replace(/^\/en(?=\/|$)/, '') || '/';
    return withBase(zh);
  }
  const en = p === '/' ? '/en/' : `/en${p}`;
  return withBase(en);
});

function toggleDark() {
  isDark.value = !isDark.value;
}

function switchLocale() {
  mobileSheetOpen.value = false;
  router.go(switchedLocaleUrl.value);
}

function handleNavSelect(item: TrackItem) {
  mobileSheetOpen.value = false;
  if (item.href) router.go(item.href);
}

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchOpen.value = !searchOpen.value;
  }
}

function onScroll() {
  scrolled.value = window.scrollY > 18;
}

watch(
  () => route.path,
  () => {
    mobileSheetOpen.value = false;
  },
);

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('scroll', onScroll);
});
</script>

<template>
  <div class="lg-app">
    <GlassOptics />
    <GlassBackdrop />

    <!-- Floating Liquid Glass Header Dock -->
    <header class="lg-header" :class="{ 'is-scrolled': scrolled }">
      <div class="lg-header-inner">
        <a :href="withBase(`${prefix}/`)" class="lg-brand lg-glass-dock lg-rim">
          <Mark class="brand-mark" />
          <span class="brand-text">{{ isEn ? siteConfig.shortName.en : siteConfig.shortName.zh }}</span>
          <PrivateBadge v-if="isPrivate" />
        </a>

        <nav class="lg-nav-desktop" :aria-label="isEn ? 'Primary Navigation' : '主导航'">
          <GlassPillTrack
            :items="navItems"
            :model-value="activeNav"
            size="md"
            @select="handleNavSelect"
          />
        </nav>

        <div class="lg-controls lg-glass-dock lg-rim">
          <button
            type="button"
            class="lg-ctrl-search"
            :title="isEn ? 'Search (⌘K)' : '搜索 (⌘K)'"
            @click="searchOpen = true"
          >
            <GlassIcon name="search" :size="15" />
            <span class="search-label">{{ isEn ? 'Search' : '搜索' }}</span>
            <kbd class="search-kbd">⌘K</kbd>
          </button>

          <button
            type="button"
            class="lg-ctrl-btn lg-ctrl-lang"
            :title="isEn ? '切换为简体中文' : 'Switch to English'"
            @click="switchLocale"
          >
            {{ isEn ? '中' : 'EN' }}
          </button>

          <button
            type="button"
            class="lg-ctrl-btn"
            :title="isDark ? (isEn ? 'Light Mode' : '浅色模式') : (isEn ? 'Dark Mode' : '深色模式')"
            @click="toggleDark"
          >
            <GlassIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
          </button>

          <a
            v-if="!isPrivate && siteConfig.repoUrl"
            :href="siteConfig.repoUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="lg-ctrl-btn desktop-only"
            title="GitHub"
          >
            <GlassIcon name="github" :size="16" />
          </a>

          <button
            type="button"
            class="lg-ctrl-btn mobile-only"
            :title="isEn ? 'More' : '更多'"
            @click="mobileSheetOpen = !mobileSheetOpen"
          >
            <GlassIcon :name="mobileSheetOpen ? 'x' : 'menu'" :size="17" />
          </button>
        </div>
      </div>
    </header>

    <!-- Mobile Drawer Sheet -->
    <Transition name="lg-sheet">
      <div v-if="mobileSheetOpen" class="lg-sheet-mask" @click.self="mobileSheetOpen = false">
        <div class="lg-sheet lg-glass-strong lg-rim">
          <div class="sheet-title">{{ isEn ? 'Navigation' : '全部页面' }}</div>
          <div class="sheet-grid">
            <a
              v-for="item in navItems"
              :key="item.value"
              :href="item.href"
              class="sheet-link"
              :class="{ active: item.value === activeNav }"
              @click="mobileSheetOpen = false"
            >
              {{ item.label }}
            </a>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Main Viewport -->
    <main class="lg-main">
      <template v-if="isCustomPage">
        <Content />
      </template>

      <div v-else class="lg-container lg-doc-wrap">
        <div v-if="isGuidePage" class="lg-guide-tabs">
          <GlassPillTrack
            :items="guideTabs"
            :model-value="activeGuideTab"
            size="md"
            @select="handleNavSelect"
          />
        </div>
        <article class="lg-doc-sheet lg-glass-strong lg-rim lg-prose">
          <Content />
        </article>
      </div>
    </main>

    <!-- Floating Footer Capsule -->
    <footer class="lg-footer">
      <div class="lg-container">
        <div class="lg-footer-pill lg-glass-dock lg-rim">
          <div class="foot-left">
            <span class="foot-name">{{ isEn ? siteConfig.name.en : siteConfig.name.zh }}</span>
            <span class="foot-sep">·</span>
            <span class="foot-aff">
              {{ isPrivate ? (isEn ? 'Internal Use Only' : '内部资料 · 请勿外传') : (isEn ? siteConfig.affiliation.en : siteConfig.affiliation.zh) }}
            </span>
          </div>
          <div class="foot-right">
            <span>© {{ new Date().getFullYear() }}</span>
          </div>
        </div>
      </div>
    </footer>

    <!-- Mobile Bottom Floating Glass Dock -->
    <nav class="lg-bottom-dock" :aria-label="isEn ? 'Mobile Navigation' : '底部导航'">
      <GlassPillTrack
        :items="mobilePrimaryItems"
        :model-value="activeNav"
        size="sm"
        full-width
        @select="handleNavSelect"
      />
    </nav>

    <GlassSearchModal :open="searchOpen" @close="searchOpen = false" />
  </div>
</template>

<style scoped>
.lg-app {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* Header Dock */
.lg-header {
  position: fixed;
  top: 14px;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 0 20px;
  pointer-events: none;
  transition: top 0.25s ease;
}

.lg-header.is-scrolled {
  top: 10px;
}

.lg-header-inner {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.lg-brand,
.lg-nav-desktop,
.lg-controls {
  pointer-events: auto;
}

.lg-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  height: 46px;
  padding: 0 16px 0 10px;
  text-decoration: none;
  color: var(--lg-ink);
  font-weight: 700;
  font-size: 14.5px;
  letter-spacing: -0.02em;
  white-space: nowrap;
  flex-shrink: 0;
  transition: transform 0.3s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.lg-brand:hover {
  transform: translateY(-1px);
}

.brand-mark {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.lg-controls {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 46px;
  padding: 0 6px;
  flex-shrink: 0;
}

.lg-ctrl-search {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 11px;
  border-radius: var(--lg-r-pill);
  border: 1px solid var(--lg-border-hair);
  background: var(--lg-glass-tint);
  color: var(--lg-ink-2);
  font-family: var(--lg-font);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, transform 0.25s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.lg-ctrl-search:hover {
  background: var(--lg-glass-lens);
  color: var(--lg-ink);
}

.search-kbd {
  font-family: var(--lg-mono);
  font-size: 10.5px;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--lg-glass-bg-subtle);
  border: 1px solid var(--lg-border-hair);
  color: var(--lg-ink-3);
}

.lg-ctrl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--lg-r-pill);
  border: none;
  background: transparent;
  color: var(--lg-ink-2);
  font-family: var(--lg-font);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  transition: background-color 0.18s ease, color 0.18s ease, transform 0.25s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.lg-ctrl-btn:hover {
  background: var(--lg-glass-lens);
  color: var(--lg-ink);
  transform: scale(1.06);
}

.lg-ctrl-btn:active {
  transform: scale(0.92);
}

/* Main */
.lg-main {
  position: relative;
  z-index: 1;
  flex: 1;
  padding-top: 86px;
  padding-bottom: 40px;
}

.lg-doc-wrap {
  padding-top: 12px;
  padding-bottom: 24px;
}

.lg-guide-tabs {
  margin-bottom: 20px;
  display: flex;
  justify-content: center;
}

.lg-doc-sheet {
  max-width: 880px;
  margin: 0 auto;
  padding: 36px 42px;
}

/* Footer */
.lg-footer {
  position: relative;
  z-index: 1;
  padding: 20px 0 36px;
}

.lg-footer-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 24px;
  font-size: 12.5px;
  color: var(--lg-ink-3);
}

.foot-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.foot-name {
  font-weight: 650;
  color: var(--lg-ink-2);
}

/* Mobile Controls & Sheet */
.mobile-only {
  display: none;
}

.lg-bottom-dock {
  display: none;
  position: fixed;
  left: 14px;
  right: 14px;
  bottom: 14px;
  z-index: 95;
}

.lg-sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 150;
  padding: 72px 16px 24px;
  background: rgba(15, 23, 42, 0.25);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}

.lg-sheet {
  max-width: 440px;
  margin: 0 auto;
  padding: 20px;
}

.sheet-title {
  font-size: 12px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--lg-ink-3);
  margin-bottom: 12px;
}

.sheet-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.sheet-link {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  border-radius: var(--lg-r-sm);
  border: 1px solid var(--lg-border-hair);
  background: var(--lg-glass-bg-subtle);
  color: var(--lg-ink);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.sheet-link.active {
  background: var(--lg-accent-grad);
  color: #fff;
}

.lg-sheet-enter-active,
.lg-sheet-leave-active {
  transition: opacity 0.2s ease;
}

.lg-sheet-enter-from,
.lg-sheet-leave-to {
  opacity: 0;
}

@media (max-width: 980px) {
  .lg-nav-desktop {
    display: none;
  }
  .desktop-only {
    display: none;
  }
  .mobile-only {
    display: inline-flex;
  }
  .search-label,
  .search-kbd {
    display: none;
  }
  .lg-ctrl-search {
    width: 34px;
    padding: 0;
    justify-content: center;
    background: transparent;
    border-color: transparent;
  }
  .lg-bottom-dock {
    display: block;
  }
  .lg-footer {
    padding-bottom: 84px;
  }
}

@media (max-width: 640px) {
  .lg-header {
    padding: 0 12px;
    top: 10px;
  }
  .brand-text {
    font-size: 13.5px;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lg-doc-sheet {
    padding: 24px 20px;
  }
  .lg-main {
    padding-top: 74px;
  }
}
</style>

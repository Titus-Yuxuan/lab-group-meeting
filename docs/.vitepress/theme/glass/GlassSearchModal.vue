<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useData, useRouter, withBase } from 'vitepress';
import GlassIcon from './GlassIcon.vue';
import reportsList from '../../.generated/reports-list.json';
import membersData from '../../.generated/members.json';
import pubsData from '../../../../data/publications.json';
import scheduleData from '../../../../data/schedule.json';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { lang } = useData();
const router = useRouter();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));

const query = ref('');
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

interface SearchResult {
  id: string;
  group: string;
  icon: string;
  title: string;
  sub: string;
  href: string;
}

const allItems = computed<SearchResult[]>(() => {
  const list: SearchResult[] = [];
  for (const r of reportsList) {
    list.push({
      id: `r-${r.slug}`,
      group: isEn.value ? 'Reports' : '组会汇报',
      icon: 'archive',
      title: isEn.value ? r.title_en : r.title,
      sub: `${r.date} · ${isEn.value ? r.speaker_en : r.speaker} · ${r.formats.join(', ')}`,
      href: withBase(`${prefix.value}/reports/${r.slug}`),
    });
  }
  for (const m of membersData) {
    list.push({
      id: `m-${m.id}`,
      group: isEn.value ? 'Members' : '成员',
      icon: 'users',
      title: isEn.value ? m.name_en : m.name,
      sub: `${isEn.value ? m.role_en : m.role_zh} · ${isEn.value ? m.focus_en.join(', ') : m.focus.join(' / ')}`,
      href: withBase(`${prefix.value}/members/${m.id}`),
    });
  }
  for (const p of pubsData) {
    list.push({
      id: `p-${p.id}`,
      group: isEn.value ? 'Publications' : '科研成果',
      icon: 'book',
      title: p.title,
      sub: `${p.year} · ${p.authors}`,
      href: withBase(`${prefix.value}/publications`),
    });
  }
  for (const s of scheduleData) {
    list.push({
      id: `s-${s.id}`,
      group: isEn.value ? 'Schedule' : '组会日程',
      icon: 'calendar',
      title: isEn.value ? s.title_en : s.title,
      sub: `${s.date} ${s.time} · ${isEn.value ? s.speakers_en.join(', ') : s.speakers.join('、')}`,
      href: withBase(`${prefix.value}/schedule`),
    });
  }
  return list;
});

const results = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allItems.value.slice(0, 8);
  return allItems.value
    .filter((item) => `${item.title} ${item.sub} ${item.group}`.toLowerCase().includes(q))
    .slice(0, 12);
});

watch(results, () => {
  activeIndex.value = 0;
});

watch(
  () => props.open,
  async (val) => {
    if (val) {
      query.value = '';
      activeIndex.value = 0;
      await nextTick();
      inputRef.value?.focus();
    }
  },
);

function go(item: SearchResult) {
  emit('close');
  router.go(item.href);
}

function onKeydown(e: KeyboardEvent) {
  if (!props.open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (results.value.length) activeIndex.value = (activeIndex.value + 1) % results.value.length;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (results.value.length) {
      activeIndex.value = (activeIndex.value - 1 + results.value.length) % results.value.length;
    }
  } else if (e.key === 'Enter' && results.value[activeIndex.value]) {
    e.preventDefault();
    go(results.value[activeIndex.value]);
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition name="lg-modal">
      <div v-if="open" class="lg-modal-mask" @click.self="emit('close')">
        <div class="lg-modal-card lg-glass-strong lg-rim" role="dialog" aria-modal="true">
          <div class="lg-modal-head">
            <GlassIcon name="search" :size="18" class="head-icon" />
            <input
              ref="inputRef"
              v-model="query"
              type="text"
              class="lg-modal-input"
              :placeholder="isEn ? 'Search reports, members, papers, schedule...' : '搜索汇报、成员、论文或组会日程...'"
            />
            <button type="button" class="lg-esc" @click="emit('close')">ESC</button>
          </div>

          <div class="lg-modal-body">
            <button
              v-for="(item, idx) in results"
              :key="item.id"
              type="button"
              class="lg-res-row"
              :class="{ active: idx === activeIndex }"
              @mouseenter="activeIndex = idx"
              @click="go(item)"
            >
              <span class="res-icon">
                <GlassIcon :name="item.icon" :size="16" />
              </span>
              <span class="res-text">
                <span class="res-title">{{ item.title }}</span>
                <span class="res-sub">{{ item.sub }}</span>
              </span>
              <span class="lg-chip">{{ item.group }}</span>
            </button>
            <div v-if="!results.length" class="res-empty">
              {{ isEn ? 'No matching results found.' : '未找到相关结果，试试换个关键词。' }}
            </div>
          </div>

          <div class="lg-modal-foot">
            <span>↑↓ {{ isEn ? 'Navigate' : '选择' }}</span>
            <span>↵ {{ isEn ? 'Open' : '打开' }}</span>
            <span>ESC {{ isEn ? 'Close' : '关闭' }}</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lg-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh 16px 24px;
  background: rgba(15, 23, 42, 0.28);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

:global(.dark) .lg-modal-mask {
  background: rgba(3, 6, 16, 0.52);
}

.lg-modal-card {
  width: min(640px, 100%);
  max-height: 74vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--lg-r-lg);
}

.lg-modal-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--lg-border-dark);
}

.head-icon {
  color: var(--lg-accent);
  flex-shrink: 0;
}

.lg-modal-input {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--lg-ink);
  font-family: var(--lg-font);
  font-size: 16px;
  outline: none;
}

.lg-modal-input::placeholder {
  color: var(--lg-ink-3);
}

.lg-esc {
  font-family: var(--lg-mono);
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid var(--lg-border-hair);
  background: var(--lg-glass-bg-subtle);
  color: var(--lg-ink-3);
  cursor: pointer;
}

.lg-modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
}

.lg-res-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: none;
  border-radius: var(--lg-r-sm);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, transform 0.14s ease;
}

.lg-res-row.active {
  background: var(--lg-glass-lens);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
}

:global(.dark) .lg-res-row.active {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.res-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--lg-glass-bg-subtle);
  border: 1px solid var(--lg-border-hair);
  color: var(--lg-accent);
  flex-shrink: 0;
}

.res-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.res-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--lg-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.res-sub {
  font-size: 12px;
  color: var(--lg-ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.res-empty {
  padding: 36px 16px;
  text-align: center;
  color: var(--lg-ink-3);
  font-size: 14px;
}

.lg-modal-foot {
  display: flex;
  gap: 18px;
  padding: 10px 18px;
  font-size: 11.5px;
  color: var(--lg-ink-3);
  border-top: 1px solid var(--lg-border-dark);
  background: var(--lg-glass-bg-subtle);
}

.lg-modal-enter-active,
.lg-modal-leave-active {
  transition: opacity 0.2s ease;
}

.lg-modal-enter-active .lg-modal-card,
.lg-modal-leave-active .lg-modal-card {
  transition: transform 0.28s cubic-bezier(0.22, 1.35, 0.36, 1), opacity 0.2s ease;
}

.lg-modal-enter-from,
.lg-modal-leave-to {
  opacity: 0;
}

.lg-modal-enter-from .lg-modal-card,
.lg-modal-leave-to .lg-modal-card {
  opacity: 0;
  transform: translateY(-10px) scale(0.96);
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useData } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassPillTrack, { type TrackItem } from '../glass/GlassPillTrack.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import pubsData from '../../../../data/publications.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));

const yearFilter = ref('');
const typeFilter = ref('all');
const keyword = ref('');
const copiedId = ref('');

const years = computed(() =>
  [...new Set(pubsData.map((p) => String(p.year)))].sort((a, b) => b.localeCompare(a)),
);

const typeLabel = (t: string) => {
  const zh: Record<string, string> = { conference: '会议', journal: '期刊', preprint: '预印本' };
  const en: Record<string, string> = { conference: 'Conference', journal: 'Journal', preprint: 'Preprint' };
  return (isEn.value ? en : zh)[t] || t;
};

const typeTabs = computed<TrackItem[]>(() => [
  { value: 'all', label: isEn.value ? 'All' : '全部', badge: pubsData.length },
  { value: 'conference', label: typeLabel('conference') },
  { value: 'journal', label: typeLabel('journal') },
  { value: 'preprint', label: typeLabel('preprint') },
]);

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return [...pubsData]
    .filter((p) => {
      if (yearFilter.value && String(p.year) !== yearFilter.value) return false;
      if (typeFilter.value !== 'all' && p.type !== typeFilter.value) return false;
      if (q) {
        const hay = [p.title, p.authors, p.venue, ...(p.tags || [])].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.year - a.year);
});

async function copyBibtex(id: string, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    copiedId.value = id;
    setTimeout(() => {
      if (copiedId.value === id) copiedId.value = '';
    }, 1800);
  } catch {
    copiedId.value = '';
  }
}
</script>

<template>
  <div class="lg-container pubs-wrap">
    <header class="lg-page-head">
      <div class="lg-eyebrow">
        <GlassIcon name="book" :size="13" />
        <span>{{ isEn ? `${pubsData.length} Papers` : `共 ${pubsData.length} 篇成果` }}</span>
      </div>
      <h1 class="lg-page-title">{{ isEn ? 'Publications' : '科研成果与论文发表' }}</h1>
      <p class="lg-page-sub">
        {{
          isEn
            ? 'Representative papers and preprints maintained in data/publications.json (example entries shown).'
            : '展示课题组代表性论文与预印本，支持一键复制 BibTeX（编辑 data/publications.json 即可更新）。'
        }}
      </p>
    </header>

    <GlassSurface variant="strong" refract class="pub-filter">
      <div class="pub-filter-inner">
        <div class="pub-search-row">
          <div class="search-box">
            <GlassIcon name="search" :size="15" class="search-ico" />
            <input
              v-model="keyword"
              type="search"
              class="lg-input search-input"
              :placeholder="isEn ? 'Search title, author, venue...' : '搜索标题、作者或会议/期刊...'"
            />
          </div>
          <select v-model="yearFilter" class="lg-select">
            <option value="">{{ isEn ? 'All Years' : '全部年份' }}</option>
            <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
          </select>
        </div>

        <GlassPillTrack
          v-model="typeFilter"
          :items="typeTabs"
          size="sm"
          :aria-label="isEn ? 'Filter by publication type' : '按类型筛选'"
        />
      </div>
    </GlassSurface>

    <div v-if="filtered.length" class="pubs-stack">
      <GlassSurface
        v-for="p in filtered"
        :key="p.id"
        variant="card"
        interactive
        class="pub-card"
      >
        <div class="pub-inner">
          <div class="pub-badges">
            <span class="lg-chip lg-chip-accent">{{ p.year }}</span>
            <span class="lg-chip lg-chip-violet">{{ typeLabel(p.type) }}</span>
            <span v-for="tag in p.tags" :key="tag" class="lg-chip">{{ tag }}</span>
          </div>
          <h3>{{ p.title }}</h3>
          <div class="pub-authors">{{ p.authors }}</div>
          <div class="pub-venue">{{ p.venue }}</div>
          <div class="pub-actions">
            <a v-if="p.pdf" :href="p.pdf" target="_blank" rel="noopener noreferrer" class="lg-btn lg-btn-sm">
              PDF <GlassIcon name="external" :size="12" />
            </a>
            <a v-if="p.code" :href="p.code" target="_blank" rel="noopener noreferrer" class="lg-btn lg-btn-sm">
              Code <GlassIcon name="external" :size="12" />
            </a>
            <a v-if="p.doi" :href="`https://doi.org/${p.doi}`" target="_blank" rel="noopener noreferrer" class="lg-btn lg-btn-sm">
              DOI <GlassIcon name="external" :size="12" />
            </a>
            <button
              v-if="p.bibtex"
              type="button"
              class="lg-btn lg-btn-sm"
              :class="{ 'lg-btn-primary': copiedId === p.id }"
              @click="copyBibtex(p.id, p.bibtex)"
            >
              <GlassIcon :name="copiedId === p.id ? 'check' : 'copy'" :size="13" />
              <span>{{ copiedId === p.id ? (isEn ? 'Copied!' : '已复制 BibTeX') : 'BibTeX' }}</span>
            </button>
          </div>
        </div>
      </GlassSurface>
    </div>

    <div v-else class="lg-empty">
      {{ isEn ? 'No publications match your filter.' : '未找到符合条件的论文记录。' }}
    </div>
  </div>
</template>

<style scoped>
.pubs-wrap {
  padding-top: 18px;
}

.pub-filter {
  margin-bottom: 22px;
}

.pub-filter-inner {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.pub-search-row {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 220px;
}

.search-ico {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--lg-ink-3);
  pointer-events: none;
  z-index: 2;
}

.search-input {
  width: 100%;
  padding-left: 38px;
}

.pubs-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pub-inner {
  padding: 24px 26px;
}

.pub-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 10px;
}

.pub-inner h3 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 720;
  line-height: 1.38;
  color: var(--lg-ink);
}

.pub-authors {
  font-size: 14px;
  color: var(--lg-ink-2);
  margin-bottom: 3px;
}

.pub-venue {
  font-size: 13.5px;
  color: var(--lg-ink-3);
  font-style: italic;
}

.pub-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
</style>

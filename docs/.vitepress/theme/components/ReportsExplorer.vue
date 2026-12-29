<script setup lang="ts">
import { computed, ref } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassPillTrack, { type TrackItem } from '../glass/GlassPillTrack.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import reportsList from '../../.generated/reports-list.json';
import facets from '../../.generated/facets.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));

const keyword = ref('');
const selectedMonth = ref('');
const selectedSpeaker = ref('');
const selectedFormat = ref('ALL');
const selectedTag = ref('');
const viewMode = ref<'grid' | 'list'>('grid');

const formatTabs = computed<TrackItem[]>(() => [
  { value: 'ALL', label: isEn.value ? 'All' : '全部格式' },
  ...facets.formats.map((f) => ({ value: f, label: f })),
]);

const viewTabs = computed<TrackItem[]>(() => [
  { value: 'grid', label: isEn.value ? 'Cards' : '卡片' },
  { value: 'list', label: isEn.value ? 'List' : '列表' },
]);

const hasFilters = computed(
  () =>
    Boolean(
      keyword.value.trim() ||
        selectedMonth.value ||
        selectedSpeaker.value ||
        selectedFormat.value !== 'ALL' ||
        selectedTag.value,
    ),
);

function resetFilters() {
  keyword.value = '';
  selectedMonth.value = '';
  selectedSpeaker.value = '';
  selectedFormat.value = 'ALL';
  selectedTag.value = '';
}

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return reportsList.filter((r) => {
    if (selectedMonth.value && r.yearMonth !== selectedMonth.value) return false;
    if (selectedSpeaker.value && r.speakerId !== selectedSpeaker.value) return false;
    if (selectedFormat.value !== 'ALL' && !r.formats.includes(selectedFormat.value)) return false;
    if (selectedTag.value && !r.tags.includes(selectedTag.value)) return false;
    if (q) {
      const hay = [
        r.title,
        r.title_en,
        r.speaker,
        r.speaker_en,
        r.summary,
        r.summary_en,
        r.date,
        ...r.tags,
        ...r.files.map((f) => f.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

const grouped = computed(() => {
  const map = new Map<string, typeof reportsList>();
  for (const r of filtered.value) {
    if (!map.has(r.yearMonth)) map.set(r.yearMonth, []);
    map.get(r.yearMonth)!.push(r);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
});
</script>

<template>
  <div class="lg-container explorer-wrap">
    <header class="lg-page-head">
      <div class="lg-eyebrow">
        <GlassIcon name="archive" :size="13" />
        <span>{{ isEn ? `${reportsList.length} Archived` : `共 ${reportsList.length} 份归档` }}</span>
      </div>
      <h1 class="lg-page-title">{{ isEn ? 'Meeting Reports Archive' : '组会汇报归档' }}</h1>
      <p class="lg-page-sub">
        {{
          isEn
            ? 'Filter reports across month, speaker, file format, tag, and keyword. Supports inline preview and original downloads.'
            : '按月份、汇报人、文件格式、标签或关键词实时筛选，支持多格式站内预览与原文件下载。'
        }}
      </p>
    </header>

    <!-- Floating Glass Filter Dock -->
    <GlassSurface variant="strong" refract class="filter-dock">
      <div class="filter-inner">
        <div class="filter-top">
          <div class="search-box">
            <GlassIcon name="search" :size="15" class="search-ico" />
            <input
              v-model="keyword"
              type="search"
              class="lg-input search-input"
              :placeholder="isEn ? 'Search title, speaker, file, tag...' : '搜索标题、汇报人、文件名或标签...'"
            />
          </div>

          <select v-model="selectedMonth" class="lg-select">
            <option value="">{{ isEn ? 'All Months' : '全部月份' }}</option>
            <option v-for="ym in facets.yearMonths" :key="ym" :value="ym">{{ ym }}</option>
          </select>

          <select v-model="selectedSpeaker" class="lg-select">
            <option value="">{{ isEn ? 'All Speakers' : '全部汇报人' }}</option>
            <option v-for="sp in facets.speakers" :key="sp.id" :value="sp.id">
              {{ isEn ? sp.name_en : sp.name }}
            </option>
          </select>

          <button v-if="hasFilters" type="button" class="lg-btn lg-btn-sm" @click="resetFilters">
            <GlassIcon name="x" :size="13" />
            <span>{{ isEn ? 'Reset' : '重置' }}</span>
          </button>
        </div>

        <div class="filter-bottom">
          <GlassPillTrack
            v-model="selectedFormat"
            :items="formatTabs"
            size="sm"
            :aria-label="isEn ? 'Filter by format' : '按格式筛选'"
          />

          <GlassPillTrack
            v-model="viewMode"
            :items="viewTabs"
            size="sm"
            :aria-label="isEn ? 'View mode' : '视图切换'"
          />
        </div>

        <div v-if="facets.tags.length" class="tag-strip">
          <button
            type="button"
            class="lg-chip"
            :class="{ active: selectedTag === '' }"
            @click="selectedTag = ''"
          >
            {{ isEn ? 'All Tags' : '全部标签' }}
          </button>
          <button
            v-for="tag in facets.tags"
            :key="tag"
            type="button"
            class="lg-chip"
            :class="{ active: selectedTag === tag }"
            @click="selectedTag = selectedTag === tag ? '' : tag"
          >
            {{ tag }}
          </button>
        </div>
      </div>
    </GlassSurface>

    <div class="result-meta">
      <span>
        {{ isEn ? `Showing ${filtered.length} report(s)` : `筛选结果：${filtered.length} 份汇报` }}
      </span>
      <a :href="withBase(`${prefix}/guide/`)" class="lg-text-link">
        <GlassIcon name="upload" :size="14" />
        <span>{{ isEn ? 'Submit new report' : '提交新汇报' }}</span>
      </a>
    </div>

    <!-- Monthly Groups -->
    <div v-if="grouped.length" class="groups-stack">
      <section v-for="[ym, items] in grouped" :key="ym" class="month-section">
        <div class="month-pill-wrap">
          <span class="month-pill lg-glass-dock lg-rim">
            <span class="ym-text">{{ ym }}</span>
            <span class="ym-count">{{ items.length }}</span>
          </span>
        </div>

        <div :class="viewMode === 'grid' ? 'cards-grid' : 'rows-list'">
          <GlassSurface
            v-for="r in items"
            :key="r.slug"
            tag="a"
            :href="withBase(`${prefix}/reports/${r.slug}`)"
            variant="card"
            interactive
            elastic
            class="report-tile"
          >
            <div :class="viewMode === 'grid' ? 'tile-card' : 'tile-row'">
              <div class="tile-main">
                <div class="tile-meta">
                  <span class="tile-date">{{ r.date }}</span>
                  <span class="dot">·</span>
                  <span class="tile-speaker">{{ isEn ? r.speaker_en : r.speaker }}</span>
                </div>
                <h3 class="tile-title">{{ isEn ? r.title_en : r.title }}</h3>
                <p v-if="viewMode === 'grid' && (r.summary || r.summary_en)" class="tile-summary">
                  {{ isEn ? r.summary_en : r.summary }}
                </p>
                <div class="tile-badges">
                  <span v-for="fmt in r.formats" :key="fmt" class="lg-chip lg-chip-accent">
                    {{ fmt }}
                  </span>
                  <span v-for="tag in r.tags" :key="tag" class="lg-chip">{{ tag }}</span>
                </div>
              </div>

              <div class="tile-side">
                <span class="file-pill">
                  <GlassIcon name="file" :size="13" />
                  {{ isEn ? `${r.fileCount} files` : `${r.fileCount} 个文件` }}
                </span>
                <span class="go-arrow">
                  {{ isEn ? 'Preview' : '预览' }}
                  <GlassIcon name="arrow-right" :size="14" />
                </span>
              </div>
            </div>
          </GlassSurface>
        </div>
      </section>
    </div>

    <div v-else class="lg-empty">
      {{ isEn ? 'No matching reports found. Try resetting filters.' : '未找到符合条件的汇报，请尝试调整筛选条件。' }}
    </div>
  </div>
</template>

<style scoped>
.explorer-wrap {
  padding-top: 18px;
}

.filter-dock {
  margin-bottom: 18px;
}

.filter-inner {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-top {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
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

.filter-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.tag-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  padding-top: 4px;
  border-top: 1px solid var(--lg-border-dark);
}

.result-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 22px;
  font-size: 13px;
  color: var(--lg-ink-3);
}

.groups-stack {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.month-pill-wrap {
  margin-bottom: 14px;
}

.month-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
}

.ym-text {
  font-family: var(--lg-mono);
  font-size: 14px;
  font-weight: 700;
  color: var(--lg-ink);
}

.ym-count {
  font-size: 11.5px;
  font-weight: 650;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--lg-accent-grad);
  color: #fff;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.rows-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tile-card {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  justify-content: space-between;
}

.tile-row {
  padding: 16px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.tile-main {
  flex: 1;
  min-width: 0;
}

.tile-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: var(--lg-ink-3);
  margin-bottom: 6px;
}

.tile-date {
  font-family: var(--lg-mono);
}

.tile-speaker {
  font-weight: 600;
  color: var(--lg-ink-2);
}

.tile-title {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.38;
  color: var(--lg-ink);
}

.tile-summary {
  margin: 0 0 14px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--lg-ink-2);
}

.tile-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tile-side {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-top: 4px;
}

.tile-row .tile-side {
  padding-top: 0;
  flex-shrink: 0;
}

.file-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--lg-ink-3);
}

.go-arrow {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 650;
  color: var(--lg-accent);
}

@media (max-width: 780px) {
  .cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassPillTrack, { type TrackItem } from '../glass/GlassPillTrack.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import scheduleData from '../../../../data/schedule.json';
import reportsList from '../../.generated/reports-list.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));

const statusFilter = ref('all');

const statusTabs = computed<TrackItem[]>(() => [
  { value: 'all', label: isEn.value ? 'All' : '全部', badge: scheduleData.length },
  { value: 'upcoming', label: isEn.value ? 'Upcoming' : '即将举行' },
  { value: 'completed', label: isEn.value ? 'Completed' : '已结束' },
]);

const reportByDate = computed(() => {
  const map = new Map<string, string>();
  for (const r of reportsList) {
    if (!map.has(r.date)) map.set(r.date, r.slug);
  }
  return map;
});

function resolveReportSlug(item: any) {
  if (item.reportSlug && reportsList.some((r) => r.slug === item.reportSlug)) {
    return item.reportSlug;
  }
  return reportByDate.value.get(item.date) || null;
}

const typeLabel = (t: string) => {
  const zh: Record<string, string> = {
    paper: '文献精读',
    progress: '进展汇报',
    demo: '工具演示',
    guest: '学术交流',
  };
  const en: Record<string, string> = {
    paper: 'Paper Reading',
    progress: 'Progress',
    demo: 'Demo',
    guest: 'Seminar',
  };
  return (isEn.value ? en : zh)[t] || t;
};

function fmtDateParts(d: string) {
  const [y, m, day] = d.split('-');
  return { y, m, day };
}

const filtered = computed(() =>
  [...scheduleData]
    .filter((s) => statusFilter.value === 'all' || s.status === statusFilter.value)
    .sort((a, b) => b.date.localeCompare(a.date)),
);
</script>

<template>
  <div class="lg-container sched-wrap">
    <header class="lg-page-head">
      <div class="lg-eyebrow">
        <GlassIcon name="calendar" :size="13" />
        <span>{{ isEn ? 'Schedule' : '组会排期' }}</span>
      </div>
      <h1 class="lg-page-title">{{ isEn ? 'Group Meeting Schedule' : '组会日程与排班表' }}</h1>
      <p class="lg-page-sub">
        {{
          isEn
            ? 'Upcoming sessions and completed records linked directly to archived reports. Edit data/schedule.json to update.'
            : '查看待召开组会与历史记录，已归档场次一键直达在线预览。编辑 data/schedule.json 即可维护。'
        }}
      </p>
    </header>

    <div class="tabs-row">
      <GlassPillTrack
        v-model="statusFilter"
        :items="statusTabs"
        size="md"
        :aria-label="isEn ? 'Filter schedule status' : '筛选日程状态'"
      />
    </div>

    <div v-if="filtered.length" class="timeline-stack">
      <GlassSurface
        v-for="item in filtered"
        :key="item.id"
        variant="card"
        interactive
        class="sched-card"
      >
        <div class="sched-inner">
          <div class="date-capsule">
            <span class="dc-ym">{{ fmtDateParts(item.date).y }}/{{ fmtDateParts(item.date).m }}</span>
            <span class="dc-day">{{ fmtDateParts(item.date).day }}</span>
            <span class="dc-time">{{ item.time.split(' ')[0] }}</span>
          </div>

          <div class="sched-main">
            <div class="sched-badges">
              <span
                class="lg-chip"
                :class="item.status === 'upcoming' ? 'lg-chip-emerald' : ''"
              >
                {{
                  item.status === 'upcoming'
                    ? isEn ? 'Upcoming' : '即将举行'
                    : isEn ? 'Completed' : '已结束'
                }}
              </span>
              <span class="lg-chip lg-chip-violet">{{ typeLabel(item.type) }}</span>
            </div>
            <h3>{{ isEn ? item.title_en : item.title }}</h3>
            <div class="sched-meta">
              <span>{{ isEn ? item.speakers_en.join(', ') : item.speakers.join('、') }}</span>
              <span>·</span>
              <span>{{ item.time }}</span>
              <span>·</span>
              <span>{{ isEn ? item.location_en : item.location }}</span>
            </div>
            <p v-if="item.notes || item.notes_en" class="sched-notes">
              {{ isEn ? item.notes_en : item.notes }}
            </p>
          </div>

          <div class="sched-action">
            <a
              v-if="resolveReportSlug(item)"
              :href="withBase(`${prefix}/reports/${resolveReportSlug(item)}`)"
              class="lg-btn lg-btn-sm lg-btn-primary"
            >
              <span>{{ isEn ? 'View Report' : '查看汇报' }}</span>
              <GlassIcon name="arrow-right" :size="13" />
            </a>
            <a
              v-else-if="item.status === 'upcoming'"
              :href="withBase(`${prefix}/guide/`)"
              class="lg-btn lg-btn-sm"
            >
              <GlassIcon name="upload" :size="13" />
              <span>{{ isEn ? 'Submit' : '去提交' }}</span>
            </a>
          </div>
        </div>
      </GlassSurface>
    </div>

    <div v-else class="lg-empty">
      {{ isEn ? 'No schedule records match this filter.' : '当前筛选下暂无日程记录。' }}
    </div>
  </div>
</template>

<style scoped>
.sched-wrap {
  padding-top: 18px;
}

.tabs-row {
  margin-bottom: 22px;
}

.timeline-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sched-inner {
  padding: 20px 24px;
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
}

.date-capsule {
  width: 78px;
  padding: 10px 6px;
  border-radius: 18px;
  background: var(--lg-glass-bg-strong);
  border: 1px solid var(--lg-border-hair);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), var(--lg-shadow-sm);
  text-align: center;
  flex-shrink: 0;
}

.dc-ym {
  display: block;
  font-family: var(--lg-mono);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--lg-accent);
}

.dc-day {
  display: block;
  font-size: 26px;
  font-weight: 800;
  color: var(--lg-ink);
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.dc-time {
  display: block;
  font-family: var(--lg-mono);
  font-size: 10.5px;
  color: var(--lg-ink-3);
}

.sched-main {
  flex: 1;
  min-width: 240px;
}

.sched-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.sched-main h3 {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 700;
  color: var(--lg-ink);
}

.sched-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 13px;
  color: var(--lg-ink-2);
}

.sched-notes {
  margin: 8px 0 0;
  font-size: 13.5px;
  color: var(--lg-ink-3);
  line-height: 1.55;
}

.sched-action {
  flex-shrink: 0;
}
</style>

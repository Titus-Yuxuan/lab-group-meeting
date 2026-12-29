<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import siteConfig from '../../../../site.config.mjs';
import reportsList from '../../.generated/reports-list.json';
import membersData from '../../.generated/members.json';
import scheduleData from '../../../../data/schedule.json';
import pubsData from '../../../../data/publications.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));

const labName = computed(() => (isEn.value ? siteConfig.name.en : siteConfig.name.zh));
const affiliation = computed(() =>
  isEn.value ? siteConfig.affiliation.en : siteConfig.affiliation.zh,
);
const description = computed(() =>
  isEn.value ? siteConfig.description.en : siteConfig.description.zh,
);

const areaIcons = ['layers', 'shield', 'cpu'];
const areaAccents = ['accent-sky', 'accent-violet', 'accent-emerald'];

const recentReports = computed(() => reportsList.slice(0, 5));
const featuredReport = computed(() => recentReports.value[0] || null);
const otherReports = computed(() => recentReports.value.slice(1));

const upcomingMeetings = computed(() =>
  scheduleData
    .filter((s) => s.status === 'upcoming')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3),
);

const stats = computed(() => [
  {
    value: reportsList.length,
    label: isEn.value ? 'Archived Reports' : '已归档汇报',
    icon: 'archive',
    tone: 'tone-sky',
    href: `${prefix.value}/reports/`,
  },
  {
    value: membersData.length,
    label: isEn.value ? 'Group Members' : '课题组成员',
    icon: 'users',
    tone: 'tone-violet',
    href: `${prefix.value}/members/`,
  },
  {
    value: pubsData.length,
    label: isEn.value ? 'Publications' : '科研成果',
    icon: 'book',
    tone: 'tone-emerald',
    href: `${prefix.value}/publications`,
  },
  {
    value: upcomingMeetings.value.length,
    label: isEn.value ? 'Upcoming Sessions' : '待召开组会',
    icon: 'calendar',
    tone: 'tone-amber',
    href: `${prefix.value}/schedule`,
  },
]);

const enMonths = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function fmtShortDate(date: string) {
  const [, m, d] = date.split('-');
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return { month: isEn.value ? enMonths[idx] : `${m || ''}月`, day: d || '' };
}
</script>

<template>
  <div class="lg-container home-wrap">
    <!-- Asymmetric Bento Liquid Glass Hero -->
    <section class="hero-bento">
      <GlassSurface variant="hero" elastic refract class="hero-main">
        <div class="hero-content">
          <div class="hero-pill-row">
            <span class="lg-eyebrow">
              <GlassIcon name="spark" :size="13" />
              <span>{{ affiliation }}</span>
            </span>
          </div>
          <h1 class="hero-title">{{ labName }}</h1>
          <p class="hero-desc">{{ description }}</p>
          <div class="hero-actions">
            <a :href="withBase(`${prefix}/reports/`)" class="lg-btn lg-btn-primary">
              <span>{{ isEn ? 'Explore Archive' : '浏览组会汇报' }}</span>
              <GlassIcon name="arrow-right" :size="15" />
            </a>
            <a :href="withBase(`${prefix}/guide/`)" class="lg-btn">
              <GlassIcon name="upload" :size="15" />
              <span>{{ isEn ? 'Submit Report' : '提交汇报' }}</span>
            </a>
            <a :href="withBase(`${prefix}/members/`)" class="lg-btn">
              <GlassIcon name="users" :size="15" />
              <span>{{ isEn ? 'Members' : '课题组成员' }}</span>
            </a>
          </div>
        </div>
      </GlassSurface>

      <!-- Floating 2x2 Glass Orbit Stat Lenses -->
      <div class="stats-bento">
        <GlassSurface
          v-for="item in stats"
          :key="item.label"
          tag="a"
          :href="withBase(item.href)"
          variant="card"
          interactive
          elastic
          class="stat-tile"
        >
          <div class="stat-inner">
            <div class="stat-icon-orb" :class="item.tone">
              <GlassIcon :name="item.icon" :size="18" />
            </div>
            <div class="stat-value">{{ item.value }}</div>
            <div class="stat-label">{{ item.label }}</div>
          </div>
        </GlassSurface>
      </div>
    </section>

    <!-- Research Directions -->
    <div class="lg-section-head">
      <div>
        <h2>{{ isEn ? 'Research Directions' : '研究方向' }}</h2>
        <p>{{ isEn ? 'Core themes explored in our weekly discussions and publications.' : '课题组持续深耕的核心研究脉络与组会研讨主题。' }}</p>
      </div>
      <a :href="withBase(`${prefix}/publications`)" class="lg-text-link">
        <span>{{ isEn ? 'View publications' : '查看全部成果' }}</span>
        <GlassIcon name="arrow-right" :size="15" />
      </a>
    </div>

    <section class="directions-grid">
      <GlassSurface
        v-for="(area, idx) in siteConfig.researchAreas"
        :key="area.title.en"
        variant="card"
        interactive
        elastic
        class="dir-card"
      >
        <div class="dir-inner">
          <div class="dir-top">
            <span class="dir-orb" :class="areaAccents[idx % areaAccents.length]">
              <GlassIcon :name="areaIcons[idx % areaIcons.length]" :size="19" />
            </span>
            <span class="dir-idx">0{{ idx + 1 }}</span>
          </div>
          <h3>{{ isEn ? area.title.en : area.title.zh }}</h3>
          <p>{{ isEn ? area.desc.en : area.desc.zh }}</p>
        </div>
      </GlassSurface>
    </section>

    <!-- Recent Reports Spotlight Bento -->
    <div class="lg-section-head">
      <div>
        <h2>{{ isEn ? 'Latest Reports' : '最新组会汇报' }}</h2>
        <p>{{ isEn ? 'Preview PDF, Markdown, HTML, and auto-converted Office decks directly in browser.' : '支持 PDF / Markdown / HTML 与 CI 自动转换 Office 文档的站内预览和下载。' }}</p>
      </div>
      <a :href="withBase(`${prefix}/reports/`)" class="lg-text-link">
        <span>{{ isEn ? 'All reports' : '进入完整归档' }}</span>
        <GlassIcon name="arrow-right" :size="15" />
      </a>
    </div>

    <section v-if="featuredReport" class="reports-bento">
      <!-- Featured Spotlight Card -->
      <GlassSurface
        tag="a"
        :href="withBase(`${prefix}/reports/${featuredReport.slug}`)"
        variant="strong"
        interactive
        elastic
        refract
        class="spotlight-card"
      >
        <div class="spotlight-inner">
          <div class="spotlight-top">
            <span class="lg-chip lg-chip-accent">
              <GlassIcon name="spark" :size="12" />
              {{ isEn ? 'Featured Latest' : '最新汇报' }}
            </span>
            <span class="spotlight-date">{{ featuredReport.date }}</span>
          </div>
          <h3 class="spotlight-title">
            {{ isEn ? featuredReport.title_en : featuredReport.title }}
          </h3>
          <p v-if="featuredReport.summary || featuredReport.summary_en" class="spotlight-summary">
            {{ isEn ? featuredReport.summary_en : featuredReport.summary }}
          </p>
          <div class="spotlight-foot">
            <div class="chip-row">
              <span class="speaker-pill">
                {{ (isEn ? featuredReport.speaker_en : featuredReport.speaker).slice(0, 1) }}
              </span>
              <span class="speaker-name">{{ isEn ? featuredReport.speaker_en : featuredReport.speaker }}</span>
              <span v-for="fmt in featuredReport.formats" :key="fmt" class="lg-chip lg-chip-violet">
                {{ fmt }}
              </span>
              <span v-for="tag in featuredReport.tags.slice(0, 2)" :key="tag" class="lg-chip">
                {{ tag }}
              </span>
            </div>
            <span class="preview-cta">
              {{ isEn ? 'Open Preview' : '打开预览' }}
              <GlassIcon name="arrow-right" :size="14" />
            </span>
          </div>
        </div>
      </GlassSurface>

      <!-- Secondary Report Tiles -->
      <div v-if="otherReports.length" class="other-reports">
        <GlassSurface
          v-for="r in otherReports"
          :key="r.slug"
          tag="a"
          :href="withBase(`${prefix}/reports/${r.slug}`)"
          variant="card"
          interactive
          class="mini-report"
        >
          <div class="mini-inner">
            <div class="mini-top">
              <span class="mini-date">{{ r.date }}</span>
              <span class="mini-speaker">{{ isEn ? r.speaker_en : r.speaker }}</span>
            </div>
            <h4>{{ isEn ? r.title_en : r.title }}</h4>
            <p v-if="r.summary || r.summary_en">
              {{ isEn ? r.summary_en : r.summary }}
            </p>
            <div class="chip-row">
              <span v-for="fmt in r.formats" :key="fmt" class="lg-chip lg-chip-accent">
                {{ fmt }}
              </span>
              <span v-for="tag in r.tags.slice(0, 2)" :key="tag" class="lg-chip">
                {{ tag }}
              </span>
            </div>
          </div>
        </GlassSurface>
      </div>
    </section>

    <div v-else class="lg-empty">
      {{ isEn ? 'No reports yet. Submit your first report via Pull Request.' : '暂无汇报记录，欢迎通过 PR 提交第一份组会汇报。' }}
    </div>

    <!-- Upcoming Schedule Rail -->
    <div class="lg-section-head">
      <div>
        <h2>{{ isEn ? 'Upcoming Schedule' : '近期组会安排' }}</h2>
      </div>
      <a :href="withBase(`${prefix}/schedule`)" class="lg-text-link">
        <span>{{ isEn ? 'Full schedule' : '查看全部日程' }}</span>
        <GlassIcon name="arrow-right" :size="15" />
      </a>
    </div>

    <section v-if="upcomingMeetings.length" class="upcoming-list">
      <GlassSurface
        v-for="s in upcomingMeetings"
        :key="s.id"
        variant="card"
        interactive
        class="upcoming-card"
      >
        <div class="upcoming-inner">
          <div class="date-orb">
            <span class="date-m">{{ fmtShortDate(s.date).month }}</span>
            <span class="date-d">{{ fmtShortDate(s.date).day }}</span>
          </div>
          <div class="upcoming-body">
            <div class="upcoming-title">{{ isEn ? s.title_en : s.title }}</div>
            <div class="upcoming-meta">
              <span>{{ s.time }}</span>
              <span>·</span>
              <span>{{ isEn ? s.speakers_en.join(', ') : s.speakers.join('、') }}</span>
              <span>·</span>
              <span>{{ isEn ? s.location_en : s.location }}</span>
            </div>
          </div>
          <span class="lg-chip lg-chip-emerald">
            {{ isEn ? 'Upcoming' : '即将举行' }}
          </span>
        </div>
      </GlassSurface>
    </section>
    <div v-else class="lg-empty">
      {{ isEn ? 'No upcoming meetings scheduled.' : '当前暂无待召开的组会日程。' }}
    </div>

    <!-- Glass Contact Strip -->
    <GlassSurface variant="subtle" class="contact-bar">
      <div class="contact-inner">
        <div class="contact-item">
          <GlassIcon name="calendar" :size="15" />
          <span>{{ isEn ? siteConfig.meetingMeta.cadence.en : siteConfig.meetingMeta.cadence.zh }}</span>
        </div>
        <div class="contact-item">
          <GlassIcon name="pin" :size="15" />
          <span>{{ isEn ? siteConfig.meetingMeta.venue.en : siteConfig.meetingMeta.venue.zh }}</span>
        </div>
        <div v-if="siteConfig.contact?.email" class="contact-item">
          <GlassIcon name="mail" :size="15" />
          <span>{{ siteConfig.contact.email }}</span>
        </div>
      </div>
    </GlassSurface>
  </div>
</template>

<style scoped>
.home-wrap {
  padding-top: 18px;
  padding-bottom: 16px;
}

/* Bento Hero */
.hero-bento {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 18px;
  align-items: stretch;
}

.hero-main .hero-content {
  padding: 40px 38px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
}

.hero-pill-row {
  margin-bottom: 8px;
}

.hero-title {
  margin: 0 0 14px;
  font-size: clamp(32px, 4.4vw, 48px);
  font-weight: 800;
  letter-spacing: -0.035em;
  line-height: 1.12;
  background: var(--lg-title-grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero-desc {
  margin: 0 0 28px;
  font-size: 16px;
  line-height: 1.72;
  color: var(--lg-ink-2);
  max-width: 560px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.stats-bento {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.stat-inner {
  padding: 22px 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  justify-content: space-between;
}

.stat-icon-orb {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
}

.tone-sky {
  background: rgba(14, 165, 233, 0.16);
  color: #0284c7;
}
.tone-violet {
  background: rgba(139, 92, 246, 0.16);
  color: #7c3aed;
}
.tone-emerald {
  background: rgba(16, 185, 129, 0.16);
  color: #059669;
}
.tone-amber {
  background: rgba(245, 158, 11, 0.16);
  color: #d97706;
}

:global(.dark) .tone-sky { color: #7dd3fc; }
:global(.dark) .tone-violet { color: #c4b5fd; }
:global(.dark) .tone-emerald { color: #6ee7b7; }
:global(.dark) .tone-amber { color: #fcd34d; }

.stat-value {
  font-size: 32px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: var(--lg-ink);
  font-variant-numeric: tabular-nums;
}

.stat-label {
  font-size: 13px;
  font-weight: 550;
  color: var(--lg-ink-3);
}

/* Research Directions */
.directions-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.dir-inner {
  padding: 24px;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.dir-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.dir-orb {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.55);
}

.accent-sky {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(59, 130, 246, 0.18));
  color: #0369a1;
}
.accent-violet {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.25), rgba(99, 102, 241, 0.18));
  color: #6d28d9;
}
.accent-emerald {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(6, 182, 212, 0.18));
  color: #047857;
}

:global(.dark) .accent-sky { color: #7dd3fc; }
:global(.dark) .accent-violet { color: #c4b5fd; }
:global(.dark) .accent-emerald { color: #6ee7b7; }

.dir-idx {
  font-family: var(--lg-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--lg-ink-3);
}

.dir-inner h3 {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 700;
  color: var(--lg-ink);
}

.dir-inner p {
  margin: 0;
  font-size: 14px;
  line-height: 1.62;
  color: var(--lg-ink-2);
}

/* Reports Bento */
.reports-bento {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.spotlight-inner {
  padding: 28px 30px;
}

.spotlight-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.spotlight-date {
  font-family: var(--lg-mono);
  font-size: 13px;
  color: var(--lg-ink-3);
}

.spotlight-title {
  margin: 0 0 10px;
  font-size: clamp(20px, 2.6vw, 26px);
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--lg-ink);
  line-height: 1.3;
}

.spotlight-summary {
  margin: 0 0 20px;
  max-width: 780px;
  font-size: 14.5px;
  line-height: 1.68;
  color: var(--lg-ink-2);
}

.spotlight-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.chip-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.speaker-pill {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--lg-accent-grad);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.speaker-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--lg-ink);
  margin-right: 4px;
}

.preview-cta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13.5px;
  font-weight: 650;
  color: var(--lg-accent);
}

.other-reports {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.mini-inner {
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.mini-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--lg-ink-3);
  margin-bottom: 8px;
}

.mini-date {
  font-family: var(--lg-mono);
}

.mini-inner h4 {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 700;
  color: var(--lg-ink);
  line-height: 1.38;
}

.mini-inner p {
  margin: 0 0 14px;
  font-size: 13.5px;
  line-height: 1.58;
  color: var(--lg-ink-2);
  flex: 1;
}

/* Upcoming Rail */
.upcoming-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upcoming-inner {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.date-orb {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: var(--lg-glass-bg-strong);
  border: 1px solid var(--lg-border-hair);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.7);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.date-m {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--lg-accent);
  line-height: 1.2;
}

.date-d {
  font-size: 21px;
  font-weight: 800;
  color: var(--lg-ink);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.upcoming-body {
  flex: 1;
  min-width: 200px;
}

.upcoming-title {
  font-size: 15.5px;
  font-weight: 680;
  color: var(--lg-ink);
}

.upcoming-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 4px;
  font-size: 13px;
  color: var(--lg-ink-3);
}

/* Contact Bar */
.contact-bar {
  margin-top: 36px;
}

.contact-inner {
  padding: 16px 22px;
  display: flex;
  flex-wrap: wrap;
  gap: 14px 28px;
  justify-content: center;
}

.contact-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--lg-ink-2);
}

.contact-item svg {
  color: var(--lg-accent);
}

@media (max-width: 920px) {
  .hero-bento {
    grid-template-columns: 1fr;
  }
  .directions-grid {
    grid-template-columns: 1fr;
  }
  .other-reports {
    grid-template-columns: 1fr;
  }
  .hero-main .hero-content {
    padding: 28px 24px;
  }
}

@media (max-width: 520px) {
  .stats-bento {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
  .spotlight-inner {
    padding: 22px 20px;
  }
}
</style>

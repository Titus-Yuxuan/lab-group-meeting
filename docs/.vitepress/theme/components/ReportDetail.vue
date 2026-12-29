<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassPillTrack, { type TrackItem } from '../glass/GlassPillTrack.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import FilePreviewer from './FilePreviewer.vue';
import siteConfig from '../../../../site.config.mjs';

const { params, lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));
const report = computed(() => params.value?.report || null);

const activeFileKey = ref('');

watch(
  report,
  (r) => {
    activeFileKey.value = r?.files?.[0]?.relPath || '';
  },
  { immediate: true },
);

const fileTabs = computed<TrackItem[]>(() =>
  (report.value?.files || []).map((f: any) => ({
    value: f.relPath,
    label: f.name,
    badge: f.ext.toUpperCase(),
  })),
);

const activeFile = computed(
  () =>
    report.value?.files?.find((f: any) => f.relPath === activeFileKey.value) ||
    report.value?.files?.[0] ||
    null,
);

const repoDirUrl = computed(() => {
  if (!report.value || siteConfig.privateMode || !siteConfig.repoUrl) return '';
  return `${siteConfig.repoUrl.replace(/\/$/, '')}/tree/main/${report.value.relDir}`;
});
</script>

<template>
  <div v-if="report" class="lg-container detail-wrap">
    <!-- Floating Breadcrumb Pill -->
    <div class="crumb-row">
      <a :href="withBase(`${prefix}/reports/`)" class="lg-btn lg-btn-sm">
        <GlassIcon name="arrow-left" :size="14" />
        <span>{{ isEn ? 'Back to Archive' : '返回汇报归档' }}</span>
      </a>
      <span class="lg-chip">{{ report.yearMonth }}</span>
    </div>

    <!-- Hero Report Header Sheet -->
    <GlassSurface variant="hero" refract class="detail-hero">
      <div class="detail-hero-inner">
        <div class="meta-row">
          <span class="lg-chip lg-chip-accent">{{ report.date }}</span>
          <a :href="withBase(`${prefix}/members/${report.speakerId}`)" class="speaker-chip">
            <span class="avatar-dot">
              {{ (isEn ? report.speaker_en : report.speaker).slice(0, 1) }}
            </span>
            <span>{{ isEn ? report.speaker_en : report.speaker }}</span>
          </a>
          <span v-for="tag in report.tags" :key="tag" class="lg-chip">{{ tag }}</span>
        </div>

        <h1 class="detail-title">{{ isEn ? report.title_en : report.title }}</h1>

        <p v-if="report.summary || report.summary_en" class="detail-summary">
          {{ isEn ? report.summary_en : report.summary }}
        </p>

        <div v-if="report.links?.length || repoDirUrl" class="action-row">
          <a
            v-for="lnk in report.links"
            :key="lnk.url"
            :href="lnk.url"
            target="_blank"
            rel="noopener noreferrer"
            class="lg-btn lg-btn-sm"
          >
            <span>{{ lnk.label }}</span>
            <GlassIcon name="external" :size="13" />
          </a>
          <a
            v-if="repoDirUrl"
            :href="repoDirUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="lg-btn lg-btn-sm"
          >
            <GlassIcon name="github" :size="14" />
            <span>{{ isEn ? 'View on GitHub' : '查看 GitHub 目录' }}</span>
          </a>
        </div>
      </div>
    </GlassSurface>

    <!-- File Switcher + Optical Previewer -->
    <section v-if="report.files?.length" class="files-wrap">
      <div class="switcher-bar">
        <GlassPillTrack
          v-model="activeFileKey"
          :items="fileTabs"
          size="md"
          :aria-label="isEn ? 'Select attachment' : '选择附件'"
        />
      </div>

      <FilePreviewer v-if="activeFile" :file="activeFile" />
    </section>

    <div v-else class="lg-empty">
      {{ isEn ? 'No attachment files found in this report folder.' : '该汇报目录中暂无附件文件。' }}
    </div>
  </div>
</template>

<style scoped>
.detail-wrap {
  padding-top: 18px;
}

.crumb-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.detail-hero {
  margin-bottom: 22px;
}

.detail-hero-inner {
  padding: 30px 34px;
}

.meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.speaker-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 12px 3px 4px;
  border-radius: var(--lg-r-pill);
  background: var(--lg-glass-bg-strong);
  border: 1px solid var(--lg-border-hair);
  text-decoration: none;
  color: var(--lg-ink);
  font-size: 13px;
  font-weight: 600;
  transition: transform 0.22s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.speaker-chip:hover {
  transform: translateY(-1px);
}

.avatar-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--lg-accent-grad);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.detail-title {
  margin: 0 0 12px;
  font-size: clamp(24px, 3.6vw, 36px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.22;
  background: var(--lg-title-grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.detail-summary {
  margin: 0;
  max-width: 780px;
  font-size: 15px;
  line-height: 1.7;
  color: var(--lg-ink-2);
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.switcher-bar {
  margin-bottom: 16px;
}

@media (max-width: 640px) {
  .detail-hero-inner {
    padding: 22px 20px;
  }
}
</style>

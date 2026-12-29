<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassIcon from '../glass/GlassIcon.vue';

const { params, lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));
const member = computed(() => params.value?.member || null);
</script>

<template>
  <div v-if="member" class="lg-container profile-wrap">
    <div class="crumb-row">
      <a :href="withBase(`${prefix}/members/`)" class="lg-btn lg-btn-sm">
        <GlassIcon name="arrow-left" :size="14" />
        <span>{{ isEn ? 'Back to Members' : '返回成员列表' }}</span>
      </a>
    </div>

    <GlassSurface variant="hero" refract class="profile-hero">
      <div class="profile-inner">
        <div class="profile-orb">
          {{ (isEn ? member.name_en : member.name).slice(0, 2) }}
        </div>
        <div class="profile-body">
          <h1>{{ isEn ? member.name_en : member.name }}</h1>
          <div class="profile-role">
            {{ isEn ? member.role_en : member.role_zh }}
            <span v-if="member.year"> · {{ member.year }}</span>
          </div>
          <p v-if="member.bio || member.bio_en" class="profile-bio">
            {{ isEn ? member.bio_en : member.bio }}
          </p>
          <div class="chip-row">
            <span v-for="f in (isEn ? member.focus_en : member.focus)" :key="f" class="lg-chip">
              {{ f }}
            </span>
            <a v-if="member.email" :href="`mailto:${member.email}`" class="lg-btn lg-btn-sm">
              <GlassIcon name="mail" :size="13" />
              <span>{{ member.email }}</span>
            </a>
            <a
              v-if="member.homepage"
              :href="member.homepage"
              target="_blank"
              rel="noopener noreferrer"
              class="lg-btn lg-btn-sm"
            >
              <span>{{ isEn ? 'Homepage' : '个人主页' }}</span>
              <GlassIcon name="external" :size="13" />
            </a>
          </div>
        </div>
      </div>
    </GlassSurface>

    <div class="lg-section-head">
      <div>
        <h2>{{ isEn ? `Report History (${member.reportCount})` : `个人汇报归档（${member.reportCount} 份）` }}</h2>
      </div>
    </div>

    <section v-if="member.reports?.length" class="timeline-list">
      <GlassSurface
        v-for="r in member.reports"
        :key="r.slug"
        tag="a"
        :href="withBase(`${prefix}/reports/${r.slug}`)"
        variant="card"
        interactive
        class="timeline-card"
      >
        <div class="tl-inner">
          <span class="tl-date">{{ r.date }}</span>
          <span class="tl-title">{{ isEn ? r.title_en : r.title }}</span>
          <div class="tl-badges">
            <span v-for="fmt in r.formats" :key="fmt" class="lg-chip lg-chip-accent">
              {{ fmt }}
            </span>
          </div>
          <GlassIcon name="arrow-right" :size="15" class="tl-arrow" />
        </div>
      </GlassSurface>
    </section>

    <div v-else class="lg-empty">
      {{ isEn ? 'No reports submitted by this member yet.' : '该成员暂未提交组会汇报。' }}
    </div>
  </div>
</template>

<style scoped>
.profile-wrap {
  padding-top: 18px;
}

.crumb-row {
  margin-bottom: 16px;
}

.profile-inner {
  padding: 32px;
  display: flex;
  gap: 22px;
  align-items: flex-start;
}

.profile-orb {
  width: 74px;
  height: 74px;
  border-radius: 24px;
  background: var(--lg-accent-grad);
  color: #ffffff;
  font-size: 22px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 14px 32px rgba(37, 99, 235, 0.3), inset 0 2px 0 rgba(255, 255, 255, 0.65);
}

.profile-body {
  flex: 1;
  min-width: 0;
}

.profile-body h1 {
  margin: 0 0 6px;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.025em;
  background: var(--lg-title-grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.profile-role {
  font-size: 14px;
  font-weight: 600;
  color: var(--lg-accent);
  margin-bottom: 10px;
}

.profile-bio {
  margin: 0 0 16px;
  font-size: 15px;
  line-height: 1.65;
  color: var(--lg-ink-2);
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tl-inner {
  padding: 18px 22px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.tl-date {
  font-family: var(--lg-mono);
  font-size: 13px;
  color: var(--lg-ink-3);
  min-width: 96px;
}

.tl-title {
  flex: 1;
  min-width: 180px;
  font-size: 15.5px;
  font-weight: 680;
  color: var(--lg-ink);
}

.tl-badges {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tl-arrow {
  color: var(--lg-accent);
}

@media (max-width: 640px) {
  .profile-inner {
    flex-direction: column;
    padding: 24px 20px;
  }
}
</style>

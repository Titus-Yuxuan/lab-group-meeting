<script setup lang="ts">
import { computed, ref } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassPillTrack, { type TrackItem } from '../glass/GlassPillTrack.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import membersData from '../../.generated/members.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
const prefix = computed(() => (isEn.value ? '/en' : ''));

const roleFilter = ref('ALL');

const roleTabs = computed<TrackItem[]>(() => [
  { value: 'ALL', label: isEn.value ? 'All' : '全部成员', badge: membersData.length },
  { value: 'PI', label: isEn.value ? 'PI' : '负责人' },
  { value: 'PhD', label: isEn.value ? 'Ph.D.' : '博士' },
  { value: 'Master', label: isEn.value ? 'M.S.' : '硕士' },
  { value: 'Alumni', label: isEn.value ? 'Alumni' : '校友' },
]);

const filtered = computed(() =>
  membersData.filter((m) => {
    if (roleFilter.value === 'ALL') return true;
    if (roleFilter.value === 'Alumni') return m.status === 'alumni';
    return m.role === roleFilter.value && m.status !== 'alumni';
  }),
);

const orbGrads = [
  'linear-gradient(135deg, #38bdf8, #2563eb)',
  'linear-gradient(135deg, #a78bfa, #6366f1)',
  'linear-gradient(135deg, #34d399, #0891b2)',
  'linear-gradient(135deg, #fb7185, #8b5cf6)',
];

function initials(name: string) {
  if (!name) return '?';
  return name.length <= 2 ? name : name.slice(0, 2);
}
</script>

<template>
  <div class="lg-container members-wrap">
    <header class="lg-page-head">
      <div class="lg-eyebrow">
        <GlassIcon name="users" :size="13" />
        <span>{{ isEn ? `${membersData.length} Members` : `共 ${membersData.length} 位成员` }}</span>
      </div>
      <h1 class="lg-page-title">{{ isEn ? 'Group Members' : '课题组成员' }}</h1>
      <p class="lg-page-sub">
        {{
          isEn
            ? 'Select any member to inspect their complete chronological meeting report archive.'
            : '点击任意成员卡片，查看该成员的全部历史组会汇报归档。'
        }}
      </p>
    </header>

    <div class="role-bar">
      <GlassPillTrack
        v-model="roleFilter"
        :items="roleTabs"
        size="md"
        :aria-label="isEn ? 'Filter members by role' : '按身份筛选'"
      />
    </div>

    <section v-if="filtered.length" class="members-grid">
      <GlassSurface
        v-for="(m, idx) in filtered"
        :key="m.id"
        tag="a"
        :href="withBase(`${prefix}/members/${m.id}`)"
        variant="card"
        interactive
        elastic
        class="member-tile"
      >
        <div class="member-inner">
          <div class="member-head">
            <div class="avatar-orb" :style="{ background: orbGrads[idx % orbGrads.length] }">
              {{ initials(isEn ? m.name_en : m.name) }}
            </div>
            <div class="member-titles">
              <div class="name-line">
                <h3>{{ isEn ? m.name_en : m.name }}</h3>
                <span v-if="m.year" class="year-pill">{{ m.year }}</span>
              </div>
              <div class="role-line">{{ isEn ? m.role_en : m.role_zh }}</div>
            </div>
          </div>

          <p v-if="m.bio || m.bio_en" class="member-bio">{{ isEn ? m.bio_en : m.bio }}</p>

          <div class="member-foot">
            <div class="chip-row">
              <span v-for="f in (isEn ? m.focus_en : m.focus).slice(0, 2)" :key="f" class="lg-chip">
                {{ f }}
              </span>
            </div>
            <span class="lg-chip lg-chip-accent">
              {{ isEn ? `${m.reportCount} reports` : `${m.reportCount} 份汇报` }}
            </span>
          </div>
        </div>
      </GlassSurface>
    </section>

    <div v-else class="lg-empty">
      {{ isEn ? 'No members in this category.' : '该分类下暂无成员记录。' }}
    </div>
  </div>
</template>

<style scoped>
.members-wrap {
  padding-top: 18px;
}

.role-bar {
  margin-bottom: 22px;
}

.members-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.member-inner {
  padding: 24px;
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 14px;
}

.member-head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.avatar-orb {
  width: 54px;
  height: 54px;
  border-radius: 18px;
  color: #ffffff;
  font-size: 16px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 10px 24px rgba(30, 58, 138, 0.22), inset 0 1.5px 0 rgba(255, 255, 255, 0.65);
}

.member-titles {
  flex: 1;
  min-width: 0;
}

.name-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.name-line h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 720;
  color: var(--lg-ink);
}

.year-pill {
  font-family: var(--lg-mono);
  font-size: 12px;
  color: var(--lg-ink-3);
}

.role-line {
  font-size: 13px;
  font-weight: 560;
  color: var(--lg-accent);
  margin-top: 2px;
}

.member-bio {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.62;
  color: var(--lg-ink-2);
  flex: 1;
}

.member-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

@media (max-width: 780px) {
  .members-grid {
    grid-template-columns: 1fr;
  }
}
</style>

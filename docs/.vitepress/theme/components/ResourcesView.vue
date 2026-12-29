<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassIcon from '../glass/GlassIcon.vue';
import resourcesData from '../../../../data/resources.json';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
</script>

<template>
  <div class="lg-container res-wrap">
    <header class="lg-page-head">
      <div class="lg-eyebrow">
        <GlassIcon name="compass" :size="13" />
        <span>{{ isEn ? 'Toolbox & Links' : '工具与模板' }}</span>
      </div>
      <h1 class="lg-page-title">{{ isEn ? 'Resources & Links' : '常用资源与工具链接' }}</h1>
      <p class="lg-page-sub">
        {{
          isEn
            ? 'Templates, academic databases, and writing tools maintained in data/resources.json.'
            : '汇总空白汇报模板、学术检索入口与写作工具（编辑 data/resources.json 即可增删）。'
        }}
      </p>
    </header>

    <section v-for="group in resourcesData" :key="group.category_en" class="res-group">
      <h2 class="group-heading">{{ isEn ? group.category_en : group.category }}</h2>
      <div class="res-grid">
        <GlassSurface
          v-for="item in group.items"
          :key="item.url"
          tag="a"
          :href="item.internal ? withBase(item.url) : item.url"
          :target="item.internal ? undefined : '_blank'"
          :rel="item.internal ? undefined : 'noopener noreferrer'"
          :download="item.internal ? '' : undefined"
          variant="card"
          interactive
          elastic
          class="res-tile"
        >
          <div class="res-inner">
            <div class="res-top">
              <span class="res-orb" :class="item.internal ? 'orb-internal' : 'orb-external'">
                <GlassIcon :name="item.internal ? 'download' : 'external'" :size="16" />
              </span>
              <span class="lg-chip" :class="item.internal ? 'lg-chip-emerald' : 'lg-chip-accent'">
                {{ item.internal ? (isEn ? 'Template' : '本地模板') : (isEn ? 'External' : '外部链接') }}
              </span>
            </div>
            <h3>{{ isEn ? item.title_en : item.title }}</h3>
            <p>{{ isEn ? item.desc_en : item.desc }}</p>
          </div>
        </GlassSurface>
      </div>
    </section>
  </div>
</template>

<style scoped>
.res-wrap {
  padding-top: 18px;
}

.res-group {
  margin-bottom: 34px;
}

.group-heading {
  margin: 0 0 14px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--lg-ink);
}

.res-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.res-inner {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
}

.res-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.res-orb {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.55);
}

.orb-internal {
  background: rgba(16, 185, 129, 0.16);
  color: #059669;
}

.orb-external {
  background: rgba(37, 99, 235, 0.14);
  color: #1d4ed8;
}

:global(.dark) .orb-internal { color: #6ee7b7; }
:global(.dark) .orb-external { color: #7dd3fc; }

.res-inner h3 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  color: var(--lg-ink);
}

.res-inner p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--lg-ink-2);
}

@media (max-width: 720px) {
  .res-grid {
    grid-template-columns: 1fr;
  }
}
</style>

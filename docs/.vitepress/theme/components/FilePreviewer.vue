<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import GlassSurface from '../glass/GlassSurface.vue';
import GlassIcon from '../glass/GlassIcon.vue';

interface ReportFile {
  name: string;
  relPath: string;
  ext: string;
  size: number;
  sizeText: string;
  downloadUrl: string;
  previewKind: string;
  previewUrl: string | null;
  htmlContent?: string | null;
}

const props = defineProps<{ file: ReportFile }>();
const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));

const resolvedDownloadUrl = computed(() => withBase(`/${props.file.downloadUrl}`));
const resolvedPreviewUrl = computed(() =>
  props.file.previewUrl ? withBase(`/${props.file.previewUrl}`) : null,
);
const resolvedIframeUrl = computed(() => {
  if (!resolvedPreviewUrl.value) return undefined;
  if (props.file.previewKind === 'pdf' || props.file.previewKind === 'office-pdf') {
    return `${resolvedPreviewUrl.value}#navpanes=0&view=FitH`;
  }
  return resolvedPreviewUrl.value;
});
</script>

<template>
  <GlassSurface variant="strong" class="viewer-bezel">
    <div class="viewer-toolbar">
      <div class="tb-info">
        <span class="lg-chip lg-chip-violet">{{ file.ext.toUpperCase() }}</span>
        <span class="tb-name">{{ file.name }}</span>
        <span class="tb-size">{{ file.sizeText }}</span>
      </div>

      <div class="tb-actions">
        <a
          v-if="resolvedPreviewUrl && (file.previewKind === 'pdf' || file.previewKind === 'office-pdf' || file.previewKind === 'html')"
          :href="resolvedPreviewUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="lg-btn lg-btn-sm"
        >
          <GlassIcon name="external" :size="13" />
          <span>{{ isEn ? 'Open Fullscreen' : '新窗口全屏打开' }}</span>
        </a>
        <a :href="resolvedDownloadUrl" :download="file.name" class="lg-btn lg-btn-sm lg-btn-primary">
          <GlassIcon name="download" :size="13" />
          <span>{{ isEn ? 'Download Original' : '下载原文件' }}</span>
        </a>
      </div>
    </div>

    <!-- PDF or CI-converted Office PDF -->
    <div v-if="file.previewKind === 'pdf' || file.previewKind === 'office-pdf'" class="frame-zone">
      <div v-if="file.previewKind === 'office-pdf'" class="info-ribbon">
        {{
          isEn
            ? 'Showing auto-converted PDF preview. Download original for the editable Office file.'
            : '当前展示由 GitHub Actions 自动转换的 PDF 预览副本，如需编辑请点击右上角「下载原文件」。'
        }}
      </div>
      <div class="frame-pad">
        <iframe :src="resolvedIframeUrl" :title="file.name" class="preview-frame" />
      </div>
      <div class="frame-foot">
        {{ isEn ? 'Cannot view inline?' : '若浏览器无法内嵌预览，请' }}
        <a :href="resolvedPreviewUrl || undefined" target="_blank" rel="noopener noreferrer">
          {{ isEn ? 'open in a new tab' : '在新窗口打开' }}
        </a>
        {{ isEn ? 'or download.' : '或直接下载原文件。' }}
      </div>
    </div>

    <!-- Markdown -->
    <div v-else-if="file.previewKind === 'markdown'" class="md-zone">
      <div class="lg-prose" v-html="file.htmlContent" />
    </div>

    <!-- Sandboxed HTML -->
    <div v-else-if="file.previewKind === 'html'" class="frame-zone">
      <div class="info-ribbon">
        {{
          isEn
            ? 'Isolated sandbox iframe (allow-scripts allow-downloads) protects the main site.'
            : '此 HTML 文件运行在独立沙箱 iframe 中（allow-scripts allow-downloads），隔离主站样式与数据。'
        }}
      </div>
      <div class="frame-pad">
        <iframe
          :src="resolvedPreviewUrl || undefined"
          :title="file.name"
          sandbox="allow-scripts allow-downloads"
          class="preview-frame"
        />
      </div>
    </div>

    <!-- Image -->
    <div v-else-if="file.previewKind === 'image'" class="img-zone">
      <img :src="resolvedPreviewUrl || undefined" :alt="file.name" />
    </div>

    <!-- Office Pending Conversion -->
    <div v-else-if="file.previewKind === 'office-pending'" class="pending-zone">
      <div class="pending-orb">
        <GlassIcon name="file" :size="28" />
      </div>
      <h3>{{ isEn ? 'Office Preview Pending CI Conversion' : 'Office 文件等待 CI 自动转换预览' }}</h3>
      <p>
        {{
          isEn
            ? 'LibreOffice is not installed in this local build environment. Once pushed to GitHub, Actions installs LibreOffice + CJK fonts and caches a PDF preview automatically.'
            : '当前构建环境未检测到 LibreOffice，暂未生成 PDF 预览副本。推送至 GitHub 后，Actions 会自动安装 LibreOffice 与中文字体并生成缓存预览；当前可直接下载原文件。'
        }}
      </p>
      <a :href="resolvedDownloadUrl" :download="file.name" class="lg-btn lg-btn-primary">
        <GlassIcon name="download" :size="15" />
        <span>{{ isEn ? `Download ${file.name}` : `下载 ${file.name}` }}</span>
      </a>
    </div>

    <!-- Other -->
    <div v-else class="pending-zone">
      <div class="pending-orb">
        <GlassIcon name="file" :size="28" />
      </div>
      <h3>{{ isEn ? 'Inline Preview Not Available' : '该格式暂不支持站内预览' }}</h3>
      <p>{{ isEn ? 'Download the original file to view locally.' : '请下载原文件后使用本地软件打开。' }}</p>
      <a :href="resolvedDownloadUrl" :download="file.name" class="lg-btn lg-btn-primary">
        <GlassIcon name="download" :size="15" />
        <span>{{ isEn ? `Download ${file.name}` : `下载 ${file.name}` }}</span>
      </a>
    </div>
  </GlassSurface>
</template>

<style scoped>
.viewer-bezel {
  overflow: hidden;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 20px;
  border-bottom: 1px solid var(--lg-border-dark);
  background: var(--lg-glass-bg-subtle);
}

.tb-info {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.tb-name {
  font-size: 14px;
  font-weight: 650;
  color: var(--lg-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tb-size {
  font-family: var(--lg-mono);
  font-size: 12px;
  color: var(--lg-ink-3);
}

.tb-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.info-ribbon {
  padding: 9px 20px;
  font-size: 12.5px;
  color: var(--lg-ink-2);
  background: rgba(37, 99, 235, 0.08);
  border-bottom: 1px solid var(--lg-border-dark);
}

:global(.dark) .info-ribbon {
  background: rgba(90, 200, 250, 0.10);
}

.frame-pad {
  padding: 12px;
}

.preview-frame {
  width: 100%;
  height: 70vh;
  min-height: 460px;
  border: 1px solid var(--lg-border-hair);
  border-radius: var(--lg-r-sm);
  display: block;
  background: #ffffff;
  box-shadow: var(--lg-shadow-sm);
}

.frame-foot {
  padding: 10px 20px;
  font-size: 12.5px;
  color: var(--lg-ink-3);
  border-top: 1px solid var(--lg-border-dark);
  background: var(--lg-glass-bg-subtle);
}

.frame-foot a {
  color: var(--lg-accent);
  font-weight: 600;
}

.md-zone {
  padding: 32px 36px;
}

.img-zone {
  padding: 24px;
  text-align: center;
}

.img-zone img {
  max-width: 100%;
  max-height: 72vh;
  border-radius: var(--lg-r-sm);
  border: 1px solid var(--lg-border-hair);
  box-shadow: var(--lg-shadow-md);
}

.pending-zone {
  padding: 56px 24px;
  text-align: center;
}

.pending-orb {
  width: 64px;
  height: 64px;
  margin: 0 auto 18px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--lg-glass-bg-strong);
  border: 1px solid var(--lg-border-hair);
  box-shadow: var(--lg-shadow-md), var(--lg-bevel);
  color: var(--lg-accent);
}

.pending-zone h3 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  color: var(--lg-ink);
}

.pending-zone p {
  max-width: 520px;
  margin: 0 auto 22px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--lg-ink-2);
}

@media (max-width: 640px) {
  .md-zone {
    padding: 22px 18px;
  }
  .preview-frame {
    height: 56vh;
    min-height: 360px;
  }
}
</style>

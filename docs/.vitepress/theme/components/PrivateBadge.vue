<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';

const { lang } = useData();
const isEn = computed(() => lang.value.startsWith('en'));
</script>

<template>
  <span class="lg-chip lg-chip-amber private-tag" :title="isEn ? 'Private mode active' : '已开启私有模式'">
    {{ isEn ? 'Internal' : '内部' }}
  </span>
</template>

<style scoped>
.private-tag {
  font-size: 10.5px;
  padding: 1px 7px;
  font-weight: 700;
}
</style>

<template>
  <div class="cyber-card" :class="{ 'clickable': hoverable }">
    <div v-if="$slots.title || title" class="card-header" :class="headerClass">
      <div class="title">
        <slot name="title">{{ title }}</slot>
      </div>
      <div class="extra">
        <slot name="extra"></slot>
      </div>
    </div>
    <div class="card-body" :class="bodyClass" :style="bodyStyle">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CSSProperties } from 'vue';

withDefaults(
  defineProps<{
    title?: string;
    hoverable?: boolean;
    bodyStyle?: CSSProperties;
    bodyClass?: string;
    headerClass?: string;
  }>(),
  {
    hoverable: false,
    bodyStyle: () => ({}),
    bodyClass: '',
    headerClass: '',
  }
);
</script>

<style lang="scss" scoped>
.cyber-card {
  background: rgba($surface-bg, 0.96);
  border: 1px solid $border-color;
  border-radius: $card-radius;
  overflow: hidden;
  box-shadow: $card-shadow;
  transition: box-shadow 0.25s ease, border-color 0.25s ease, transform 0.25s ease;
  display: flex;
  flex-direction: column;

  &.clickable:hover {
    box-shadow: $cyber-shadow;
    border-color: rgba($primary-color, 0.28);
    transform: translateY(-1px);
  }

  .card-header {
    padding: 14px 18px;
    border-bottom: 1px solid $border-color;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;

    .title {
      font-size: 15px;
      font-weight: 600;
      color: $text-color;
      line-height: 1.3;
    }

    .extra {
      color: $text-color-secondary;
      font-size: 12px;
    }
  }

  .card-body {
    padding: 18px;
    flex: 1;
    min-height: 0;
    background: transparent;
  }
}

@media (max-width: 768px) {
  .cyber-card {
    .card-header {
      padding: 12px 14px;
    }

    .card-body {
      padding: 14px;
    }
  }
}
</style>

<template>
  <div ref="hostRef" class="nx-reference-popover">
    <div class="nx-popover-content">
      <span v-if="isStringContent">{{ stringContent }}</span>
      <component
        v-else-if="componentContent"
        :is="componentContent"
        :matchedText="matchedText"
        :captureGroups="captureGroups"
        :lineNumber="lineNumber"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch, onUnmounted, ref, type Component } from 'vue';
import type { CodeViewerTheme } from '@ngeenx/nx-code-viewer-utils';
import {
  createReferencePopover,
  type ReferencePopover as PopoverHandle,
} from '@ngeenx/nx-code-viewer-utils/reference-popover';

interface Props {
  content: string | Component;
  anchorElement: HTMLElement;
  theme?: CodeViewerTheme;
  visible?: boolean;
  matchedText?: string;
  captureGroups?: readonly string[];
  lineNumber?: number;
}

const props = withDefaults(defineProps<Props>(), {
  theme: 'dark',
  visible: false,
  matchedText: '',
  captureGroups: () => [],
  lineNumber: 0,
});

const emit = defineEmits<{
  mouseEnter: [];
  mouseLeave: [];
}>();

const hostRef = ref<HTMLElement | null>(null);
let popover: PopoverHandle | null = null;

const isStringContent = computed(() => typeof props.content === 'string');
const stringContent = computed(() => (typeof props.content === 'string' ? props.content : ''));
const componentContent = computed(() => (typeof props.content !== 'string' ? props.content : null));

watch(
  [() => props.anchorElement, () => props.visible],
  async ([anchor, isVisible]) => {
    closePopover();

    if (isVisible && anchor) {
      // Wait for the next tick so the nx-popover-content DOM is rendered
      await new Promise((resolve) => requestAnimationFrame(resolve));
      openPopover(anchor);
    }
  },
  { immediate: true },
);

onUnmounted(() => {
  closePopover();
});

function openPopover(anchor: HTMLElement): void {
  // Brings the content back, so it goes before the search for it
  closePopover();

  const contentEl = hostRef.value?.querySelector('.nx-popover-content') as HTMLElement | null;
  if (!contentEl) return;

  popover = createReferencePopover(anchor, {
    content: contentEl,
    theme: props.theme,
    onMouseEnter: () => emit('mouseEnter'),
    onMouseLeave: () => emit('mouseLeave'),
  });
}

function closePopover(): void {
  popover?.destroy();
  popover = null;
}
</script>

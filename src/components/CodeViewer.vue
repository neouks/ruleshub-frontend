<template>
  <div ref="editorRef" class="code-viewer"></div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { keymap } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { yaml } from '@codemirror/lang-yaml';
import { autocompletion } from '@codemirror/autocomplete';
import { lintGutter, linter } from '@codemirror/lint';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import YAML from 'yaml';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    content?: string;
    readonly?: boolean;
  }>(),
  {
    modelValue: undefined,
    content: '',
    readonly: true,
  }
);
const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const editorRef = ref<HTMLElement | null>(null);
let editorView: EditorView | null = null;
const editorContent = computed(() => (props.modelValue ?? props.content ?? ''));

const yamlLinter = linter((view) => {
  try {
    YAML.parse(view.state.doc.toString());
    return [];
  } catch (error: any) {
    const pos = typeof error?.pos === 'number' ? error.pos : 0;
    const line = view.state.doc.lineAt(pos);
    return [
      {
        from: line.from,
        to: line.to,
        severity: 'error',
        message: error?.message || 'YAML 语法错误',
      },
    ];
  }
});

const buildExtensions = () => [
  basicSetup,
  keymap.of([indentWithTab]),
  yaml(),
  EditorView.lineWrapping,
  autocompletion({ activateOnTyping: true }),
  lintGutter(),
  yamlLinter,
  EditorView.updateListener.of((update) => {
    if (!update.docChanged) return;
    emit('update:modelValue', update.state.doc.toString());
  }),
  vscodeDark,
  EditorView.editable.of(!props.readonly),
  EditorView.theme({
    '&': { height: '100%' },
    '.cm-content': {
      fontFamily: 'Monaco, Menlo, monospace',
      fontSize: '12px',
      lineHeight: '1.6',
    },
    '.cm-gutters': {
      fontFamily: 'Monaco, Menlo, monospace',
      fontSize: '12px',
    },
  }),
];

const createEditor = (content: string) => {
  if (!editorRef.value) return;
  editorRef.value.innerHTML = '';
  editorView = new EditorView({
    state: EditorState.create({
      doc: content,
      extensions: buildExtensions(),
    }),
    parent: editorRef.value,
  });
};

const destroyEditor = () => {
  if (editorView) {
    editorView.destroy();
    editorView = null;
  }
};

const syncContent = (content: string) => {
  if (!editorView) return;
  const current = editorView.state.doc.toString();
  if (current === content) return;
  editorView.dispatch({
    changes: { from: 0, to: editorView.state.doc.length, insert: content },
  });
};

const rebuildEditor = () => {
  destroyEditor();
  createEditor(editorContent.value);
};

watch(
  editorContent,
  (value) => syncContent(value ?? '')
);

watch(
  () => props.readonly,
  () => {
    rebuildEditor();
  }
);

onMounted(() => {
  createEditor(editorContent.value);
});

onBeforeUnmount(() => {
  destroyEditor();
});
</script>

<style scoped>
.code-viewer {
  width: 100%;
  height: 100%;
}
</style>

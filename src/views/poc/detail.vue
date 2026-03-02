<template>
  <PageContainer>
    <div class="poc-detail-layout" v-if="poc">
      <CyberCard class="header-card">
        <div class="header-content">
          <div class="header-left">
            <a-button type="link" @click="handleBackToList" class="back-btn">
              <arrow-left-outlined /> 返回列表
            </a-button>
            <h2 class="poc-title">{{ editMode ? editFields.name || '未命名POC' : poc.info.name }}</h2>
            <div class="tags-row">
              <a-tag :color="getSeverityColor(currentSeverity)">{{ currentSeverity || 'unknown' }}</a-tag>
              <a-tag v-for="tag in poc.info.tags" :key="tag" :color="getStableTagColor(tag)">{{ tag }}</a-tag>
            </div>
          </div>
          <div class="header-right">
            <a-space v-if="!editMode" class="header-action-group" size="middle">
              <a-button class="header-action-btn" @click="openEditMode">
                <edit-outlined /> 编辑
              </a-button>
              <a-popconfirm
                title="确认删除该 POC？"
                ok-text="确认"
                cancel-text="取消"
                @confirm="handleDeleteCurrentPoc"
              >
                <a-button class="header-action-btn" danger :loading="deleting">
                  <delete-outlined /> 删除
                </a-button>
              </a-popconfirm>
              <a-button class="header-action-btn" type="primary" @click="handleTest">
                <radar-outlined /> 测试此POC
              </a-button>
            </a-space>
            <a-space v-else class="header-action-group" size="middle">
              <a-button class="header-action-btn" @click="cancelEditMode">取消</a-button>
              <a-button class="header-action-btn" type="primary" :loading="saving" @click="handleSaveEdit">保存修改</a-button>
            </a-space>
          </div>
        </div>
      </CyberCard>

      <div class="content-grid">
        <div class="left-col">
          <CyberCard class="info-card">
            <a-descriptions bordered :column="1" size="small" class="inline-edit-descriptions">
              <a-descriptions-item label="模板 ID">
                <span>{{ editMode ? editFields.templateId || '-' : poc.template_id }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="POC名称">
                <span>{{ editMode ? editFields.name || '未命名POC' : poc.info.name }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="作者">
                <span>{{ editMode ? editFields.author || '-' : poc.info.author || '-' }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="风险等级">
                <span>{{ currentSeverity || 'unknown' }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="创建时间">{{ poc.created_at }}</a-descriptions-item>
              <a-descriptions-item label="更新时间">{{ poc.updated_at }}</a-descriptions-item>
            </a-descriptions>
          </CyberCard>

          <CyberCard class="desc-card">
            <p class="description-text">{{ currentDescription || '暂无描述' }}</p>

            <div class="references">
              <h4>参考链接:</h4>
              <ul v-if="currentReferenceList.length">
                <li v-for="ref in currentReferenceList" :key="ref">
                  <a :href="ref" target="_blank">{{ ref }}</a>
                </li>
              </ul>
              <p v-else class="references-empty">{{ editMode ? '-' : '暂无参考链接' }}</p>
            </div>
          </CyberCard>
        </div>

        <div class="right-col">
          <CyberCard class="code-card" :body-style="{ padding: 0, height: '100%' }">
            <CodeViewer
              v-if="editMode"
              v-model="editSource"
              :readonly="false"
              class="detail-code-editor detail-code-editor--editing"
            />
            <CodeViewer v-else :content="poc.raw_content" class="detail-code-editor" />
          </CyberCard>
        </div>
      </div>
    </div>

    <div v-else-if="loading" class="loading-state">
      <a-spin size="large" tip="正在加载POC详情..." />
    </div>

    <div v-else class="error-state">
      <inbox-outlined style="font-size: 48px; color: #ccc" />
      <p>未找到该POC信息</p>
      <a-button @click="handleBackToList">返回列表</a-button>
    </div>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message, Modal } from 'ant-design-vue';
import { ArrowLeftOutlined, RadarChartOutlined as RadarOutlined, InboxOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import CodeViewer from '@/components/CodeViewer.vue';
import { getPocDetail, updatePoc, deletePoc, testPoc } from '@/api/poc';
import { createEditableFieldsFromPoc, createEmptyPocEditableFields, extractEditableFieldsFromSource, type PocEditableFields } from '@/utils/pocInlineEdit';
import { getStableTagColor } from '@/utils/tagColor';
import type { POC } from '@/types/api';

const route = useRoute();
const router = useRouter();
const poc = ref<POC | null>(null);
const loading = ref(false);
const editMode = ref(false);
const saving = ref(false);
const deleting = ref(false);
const editSource = ref('');
const editFields = reactive<PocEditableFields>(createEmptyPocEditableFields());

const currentSeverity = computed(() => {
  if (!poc.value) return '';
  return editMode.value ? (editFields.severity || poc.value.info?.severity || '') : (poc.value.info?.severity || '');
});

const currentDescription = computed(() => {
  if (!poc.value) return '';
  return editMode.value ? (editFields.description || '') : (poc.value.info?.description || '');
});

const parseReferenceText = (text: string) => {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
};

const currentReferenceList = computed(() => {
  if (!poc.value) return [];
  return editMode.value
    ? parseReferenceText(editFields.referenceText || '')
    : (poc.value.info?.reference || []);
});

const applyEditFields = (next: PocEditableFields) => {
  editFields.templateId = next.templateId;
  editFields.name = next.name;
  editFields.author = next.author;
  editFields.severity = next.severity;
  editFields.description = next.description;
  editFields.referenceText = next.referenceText;
};

const initEditState = () => {
  if (!poc.value) return;
  applyEditFields(createEditableFieldsFromPoc(poc.value));
  editSource.value = poc.value.raw_content || '';
};

const fetchDetail = async () => {
  const id = route.params.id as string;
  if (!id) return;

  loading.value = true;
  try {
    const res = await getPocDetail(id);
    poc.value = res as POC;
  } catch (error) {
    console.error('Failed to fetch POC detail', error);
    message.error('网络错误，无法获取数据');
  } finally {
    loading.value = false;
  }
};

const getSeverityColor = (severity?: string) => {
  switch (severity?.toLowerCase()) {
    case 'critical': return '#f5222d';
    case 'high': return '#fa8c16';
    case 'medium': return '#1890ff';
    case 'low': return '#52c41a';
    default: return 'default';
  }
};

const handleTest = async () => {
  if (!poc.value?.id) {
    message.warning('当前 POC 不可测试');
    return;
  }
  const target = window.prompt('请输入测试目标 URL/IP');
  if (!target || !target.trim()) return;

  try {
    const res = await testPoc(poc.value.id, target.trim());
    const resultText = typeof res?.result === 'string'
      ? res.result
      : JSON.stringify(res ?? {}, null, 2);
    Modal.info({
      title: '测试结果',
      content: resultText || '无返回结果',
      width: 760,
    });
  } catch (error: any) {
    console.error('Failed to test POC', error);
    message.error(error?.response?.data?.msg || error?.message || '测试失败');
  }
};

const handleBackToList = () => {
  router.push({ name: 'POC' });
};

const openEditMode = () => {
  if (!poc.value) {
    message.warning('暂无可编辑内容');
    return;
  }
  initEditState();
  editMode.value = true;
};

const cancelEditMode = () => {
  editMode.value = false;
};

const handleSaveEdit = async () => {
  if (!poc.value?.id) {
    message.error('无效的 POC ID');
    return;
  }
  if (!editSource.value.trim()) {
    message.warning('POC 源码不能为空');
    return;
  }

  if (!extractEditableFieldsFromSource(editSource.value)) {
    message.error('源码 YAML 格式错误，请修复后重试');
    return;
  }

  const finalSource = editSource.value.trim();
  saving.value = true;
  try {
    await updatePoc(poc.value.id, finalSource);
    message.success('POC 更新成功');
    editMode.value = false;
    await fetchDetail();
  } catch (error: any) {
    console.error('Failed to update POC', error);
    message.error(error?.response?.data?.msg || error?.message || '更新失败');
  } finally {
    saving.value = false;
  }
};

const handleDeleteCurrentPoc = async () => {
  if (!poc.value?.id) return;
  deleting.value = true;
  try {
    await deletePoc(poc.value.id);
    message.success('POC 删除成功');
    router.push({ name: 'POC' });
  } catch (error: any) {
    console.error('Failed to delete POC', error);
    message.error(error?.response?.data?.msg || error?.message || '删除失败');
  } finally {
    deleting.value = false;
  }
};

watch(
  editSource,
  (value) => {
    if (!editMode.value) return;
    const next = extractEditableFieldsFromSource(value);
    if (!next) return;
    applyEditFields(next);
  }
);

onMounted(() => {
  fetchDetail();
});
</script>

<style lang="scss" scoped>
.poc-detail-layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;

  :deep(.cyber-card),
  :deep(.card-body) {
    border-radius: 0;
  }

  .header-card {
    flex-shrink: 0;
    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;

      .header-left {
        .back-btn { padding-left: 0; color: $text-color-secondary; margin-bottom: 8px; display: block; }
        .poc-title { margin: 0 0 12px 0; font-size: 20px; font-weight: 600; color: $text-color; }
        .tags-row { display: flex; gap: 8px; flex-wrap: wrap; }
      }

      .header-right {
        .header-action-group {
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }

        .header-action-btn {
          min-width: 96px;
          height: 34px;
          padding-inline: 14px;
          font-size: 13px;
          line-height: 1;
        }
      }
    }
  }

  .content-grid {
    display: grid;
    grid-template-columns: 400px 1fr;
    gap: 20px;
    flex: 1;
    min-height: 0;

    .left-col {
      display: flex;
      flex-direction: column;
      gap: 20px;
      overflow-y: auto;
    }

    .right-col {
      overflow: hidden;
      .code-card {
        height: 100%;
        display: flex;
        flex-direction: column;
        min-height: 420px;
      }

      .detail-code-editor {
        flex: 1;
        overflow: hidden;
        border-radius: 0;

        :deep(.cm-editor) {
          height: 100%;
        }
      }

      .detail-code-editor--editing {
        :deep(.cm-content) {
          cursor: text;
        }
      }
    }
  }
}

.loading-state,
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 16px;
  color: $text-color-secondary;
}

.inline-edit-descriptions {
  :deep(.ant-descriptions-item-content) {
    vertical-align: middle;
  }
}

.description-text {
  line-height: 1.6;
  color: $text-color;
  margin-bottom: 16px;
}

.references {
  h4 { font-size: 14px; margin-bottom: 8px; color: $text-color; }
  ul { padding-left: 20px; margin: 0; }
  li { margin-bottom: 4px; }
  a { color: $primary-color; word-break: break-all; }

  .references-empty {
    margin: 0;
    color: $text-color-secondary;
    font-size: 13px;
  }
}
</style>

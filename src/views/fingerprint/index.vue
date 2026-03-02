<template>
  <PageContainer>
    <div class="fingerprint-layout">
      <CyberCard class="table-card" :body-style="{ padding: 0 }">
        <div class="table-header-toolbar">
          <div class="toolbar-top">
            <div class="toolbar-title">
              <div class="title-main">产品指纹</div>
              <div class="title-sub">与后端实时对接，支持检索、编辑、删除与导出</div>
            </div>
            <div class="toolbar-right">
              <a-input
                v-model:value="keyword"
                placeholder="搜索指纹名称或 DSL"
                allow-clear
                class="keyword-input"
                @pressEnter="handleSearch"
              />
              <a-button type="primary" @click="handleSearch">搜索</a-button>
              <a-button :loading="exportLoading" @click="handleExport">
                <template #icon><download-outlined /></template>
                导出
              </a-button>
              <a-upload
                :show-upload-list="false"
                accept=".yaml,.yml,text/yaml,application/x-yaml"
                :custom-request="handleImportFingerprints"
              >
                <a-button :loading="importLoading">
                  <template #icon><upload-outlined /></template>
                  导入
                </a-button>
              </a-upload>
              <a-popconfirm
                v-if="selectedRowKeys.length > 0"
                title="确认删除选中的指纹？"
                ok-text="确认"
                cancel-text="取消"
                @confirm="handleBatchDelete"
              >
                <a-button danger :loading="batchDeleting">
                  <template #icon><delete-outlined /></template>
                  删除
                </a-button>
              </a-popconfirm>
              <a-button type="primary" ghost @click="handleOpenCreateModal">
                <template #icon><plus-outlined /></template>
                新增指纹
              </a-button>
            </div>
          </div>

          <div class="latest-update-bar">
            <clock-circle-outlined />
            <span class="label">指纹库最后一次修改时间</span>
            <span class="value">{{ latestUpdatedAtDisplay }}</span>
          </div>

          <div class="table-selection-bar" v-if="selectedRowKeys.length">
            <span>已选择 {{ selectedRowKeys.length }} 项</span>
            <a-button type="link" size="small" @click="clearSelection">清空选择</a-button>
          </div>
        </div>

        <transition name="table-page-fade" mode="out-in">
          <div :key="tablePageTransitionKey">
            <a-table
              :columns="tableColumns"
              :data-source="data"
              :row-key="getRowKey"
              :row-selection="rowSelection"
              :loading="loading"
              :pagination="pagination"
              :scroll="{ x: 1160 }"
              @change="handleTableChange"
              @resizeColumn="handleResizeColumn"
              size="middle"
              class="cyber-table"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'id'">
                  <span class="id-cell" :title="record.id">{{ formatId(record.id) }}</span>
                </template>

                <template v-else-if="column.key === 'name'">
                  <div
                    class="fingerprint-name"
                    :title="record.name || '-'"
                    @click="handleOpenDetail(record)"
                  >
                    {{ formatFingerprintName(record.name) }}
                  </div>
                </template>

                <template v-else-if="column.key === 'tags'">
                  <div class="table-tags">
                    <a-tag
                      v-for="(tag, index) in getVisibleTags(record.tags)"
                      :key="`table-tag-${record.id}-${index}`"
                    >
                      {{ tag }}
                    </a-tag>
                    <a-tooltip v-if="getHiddenTagCount(record.tags)" :title="getTagTooltip(record.tags)">
                      <a-tag>+{{ getHiddenTagCount(record.tags) }}</a-tag>
                    </a-tooltip>
                    <span v-if="!record.tags || record.tags.length === 0">-</span>
                  </div>
                </template>

                <template v-else-if="column.key === 'path'">
                  <a-tooltip :title="record.path || '-'">
                    <code class="path-preview">{{ record.path || '-' }}</code>
                  </a-tooltip>
                </template>

                <template v-else-if="column.key === 'dsl'">
                  <div class="dsl-preview-wrap" v-if="record.dsl && record.dsl.length">
                    <a-tooltip :title="record.dsl[0]">
                      <code class="dsl-preview">{{ truncateText(record.dsl[0], 120) }}</code>
                    </a-tooltip>
                    <a-tag v-if="record.dsl.length > 1">+{{ record.dsl.length - 1 }}</a-tag>
                  </div>
                  <span v-else>-</span>
                </template>

                <template v-else-if="column.key === 'updated_at'">
                  <span>{{ formatDateTime(record.updated_at) }}</span>
                </template>
              </template>
            </a-table>
          </div>
        </transition>
      </CyberCard>
    </div>

    <a-modal
      v-model:open="createModalVisible"
      title="新增指纹"
      width="720px"
      :footer="null"
      :body-style="{ padding: '18px 22px' }"
      @cancel="handleCloseCreateModal"
      centered
    >
      <div class="fingerprint-create-modal">
        <a-form layout="vertical">
          <a-form-item label="指纹名称" required>
            <a-input v-model:value="createForm.name" allow-clear placeholder="请输入指纹名称" />
          </a-form-item>

          <a-form-item label="Tags（逗号分隔）">
            <a-input v-model:value="createForm.tagsText" allow-clear placeholder="例如：web, nginx" />
          </a-form-item>

          <a-form-item label="Path（每行一条）">
            <a-textarea
              v-model:value="createForm.pathText"
              :rows="3"
              placeholder="每行一个 path，例如 /admin 或 /login"
            />
          </a-form-item>

          <a-form-item label="DSL 规则（每行一条）" required>
            <a-textarea
              v-model:value="createForm.dslText"
              :rows="8"
              placeholder="请输入 DSL 规则，每行一条"
            />
          </a-form-item>
        </a-form>

        <div class="modal-actions">
          <a-space>
            <a-button @click="handleCloseCreateModal">取消</a-button>
            <a-button type="primary" :loading="createSaving" @click="handleCreate">创建</a-button>
          </a-space>
        </div>
      </div>
    </a-modal>

    <a-modal
      v-model:open="detailModalVisible"
      title="指纹详情"
      width="760px"
      :footer="null"
      :body-style="{ padding: '18px 22px' }"
      @cancel="handleCloseDetailModal"
      centered
    >
      <div class="fingerprint-detail-modal">
        <a-spin v-if="detailLoading" size="large" />

        <template v-else-if="detailData">
          <div class="detail-header">
            <div class="detail-title">{{ detailForm.name || detailData.name || '未命名指纹' }}</div>
            <a-space class="detail-action-group" size="middle">
              <a-popconfirm
                title="确认删除该指纹？"
                ok-text="确认"
                cancel-text="取消"
                @confirm="handleDeleteDetail"
              >
                <a-button class="detail-action-btn" danger :loading="detailDeleting">删除</a-button>
              </a-popconfirm>
              <a-button class="detail-action-btn" type="primary" :loading="detailSaving" @click="handleSaveDetail">保存修改</a-button>
            </a-space>
          </div>

          <a-descriptions bordered :column="1" size="small" class="detail-descriptions">
            <a-descriptions-item label="ID">{{ detailData.id }}</a-descriptions-item>
            <a-descriptions-item label="最后修改时间">
              <span>{{ formatDateTime(detailData.updated_at) }}</span>
            </a-descriptions-item>
            <a-descriptions-item label="创建时间">{{ formatDateTime(detailData.created_at) }}</a-descriptions-item>
            <a-descriptions-item label="Tags">
              <div class="detail-tags">
                <a-tag
                  v-for="(tag, index) in getVisibleTags(detailData.tags)"
                  :key="`detail-tag-${index}-${tag}`"
                >
                  {{ tag }}
                </a-tag>
                <a-tooltip v-if="getHiddenTagCount(detailData.tags)" :title="getTagTooltip(detailData.tags)">
                  <a-tag>+{{ getHiddenTagCount(detailData.tags) }}</a-tag>
                </a-tooltip>
                <span v-if="!detailData.tags || detailData.tags.length === 0" class="readonly-text">-</span>
              </div>
            </a-descriptions-item>
            <a-descriptions-item label="Path">
              <a-tooltip :title="detailData.path || '-'">
                <code class="path-text">{{ detailData.path || '-' }}</code>
              </a-tooltip>
            </a-descriptions-item>
          </a-descriptions>

          <div class="detail-form-wrap">
            <a-form layout="vertical">
              <a-form-item label="指纹名称">
                <a-input v-model:value="detailForm.name" allow-clear />
              </a-form-item>

              <a-form-item label="DSL 规则（每行一条）">
                <a-textarea
                  v-model:value="detailForm.dslText"
                  :rows="8"
                  placeholder="请输入 DSL 规则，每行一条"
                />
              </a-form-item>
            </a-form>
          </div>
        </template>

        <div v-else class="detail-empty">未找到该指纹</div>
      </div>
    </a-modal>
  </PageContainer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, onMounted } from 'vue';
import { message } from 'ant-design-vue';
import { ClockCircleOutlined, DeleteOutlined, DownloadOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import { createFingerprint, deleteFingerprint, getFingerprintDetail, listFingerprints, updateFingerprint } from '@/api/fingerprint';
import { exportFingerprints, importFingerprints } from '@/api/transfer';
import { useResizableTableColumns } from '@/utils/tableResizable';
import type { Fingerprint } from '@/types/api';

interface FingerprintEditForm {
  name: string;
  dslText: string;
}

interface FingerprintCreateForm {
  name: string;
  tagsText: string;
  pathText: string;
  dslText: string;
}

const loading = ref(false);
const exportLoading = ref(false);
const importLoading = ref(false);
const batchDeleting = ref(false);
const createModalVisible = ref(false);
const createSaving = ref(false);
const keyword = ref('');
const sortField = ref('');
const sortOrder = ref('');
const data = ref<Fingerprint[]>([]);
const selectedRowKeys = ref<string[]>([]);

const detailModalVisible = ref(false);
const detailLoading = ref(false);
const detailSaving = ref(false);
const detailDeleting = ref(false);
const detailData = ref<Fingerprint | null>(null);

const detailForm = reactive<FingerprintEditForm>({
  name: '',
  dslText: '',
});

const createForm = reactive<FingerprintCreateForm>({
  name: '',
  tagsText: '',
  pathText: '',
  dslText: '',
});

const pagination = ref({
  current: 1,
  pageSize: 20,
  total: 0,
  showSizeChanger: true,
  showTotal: (total: number) => `共 ${total} 条`,
});

const columns = computed(() => [
  { title: 'ID', dataIndex: 'id', key: 'id', width: 120 },
  { title: '指纹名称', key: 'name', width: 180 },
  { title: 'Tags', key: 'tags', width: 160 },
  { title: 'Path', key: 'path', width: 180 },
  { title: '规则预览 (DSL)', key: 'dsl', minWidth: 300 },
  {
    title: '最后修改时间',
    dataIndex: 'updated_at',
    key: 'updated_at',
    width: 160,
    sorter: true,
    sortDirections: ['descend', 'ascend'],
    sortOrder: sortField.value === 'updated_at' ? (sortOrder.value || null) : null,
  },
]);
const { tableColumns, handleResizeColumn } = useResizableTableColumns(columns);

const getRowKey = (record: Fingerprint) => record.id;

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  preserveSelectedRowKeys: true,
  onChange: (keys: (string | number)[]) => {
    selectedRowKeys.value = keys.map((item) => String(item));
  },
}));
const tablePageTransitionKey = computed(() =>
  `${pagination.value.current}-${pagination.value.pageSize}`
);

const tagDisplayLimit = 2;

const normalizeTagList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item ?? '').trim())
      .filter((item) => item.length > 0);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.includes(',')) {
      return trimmed.split(',').map((item) => item.trim()).filter((item) => item.length > 0);
    }
    return [trimmed];
  }
  return [];
};

const normalizePathValue = (value: unknown) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item ?? '').trim())
      .filter((item) => item.length > 0)
      .join(', ');
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
};

const normalizeDslValue = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const lines: string[] = [];

  value.forEach((item) => {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed) lines.push(trimmed);
      return;
    }
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const candidates = [obj.dsl, obj.expr, obj.expression, obj.rule, obj.match];
      candidates.forEach((candidate) => {
        if (typeof candidate === 'string' && candidate.trim()) {
          lines.push(candidate.trim());
        } else if (Array.isArray(candidate)) {
          candidate.forEach((line) => {
            if (typeof line === 'string' && line.trim()) lines.push(line.trim());
          });
        }
      });
    }
  });

  return lines;
};

const normalizeFingerprint = (raw: any): Fingerprint => {
  const dsl = normalizeDslValue(raw?.dsl);
  const path = normalizePathValue(raw?.path ?? raw?.PATH);

  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    tags: normalizeTagList(raw?.tags ?? raw?.tag_list ?? raw?.metadata?.tags),
    path,
    dsl,
    created_at: String(raw?.created_at ?? ''),
    updated_at: String(raw?.updated_at ?? ''),
  };
};

const parseFingerprintList = (res: any) => {
  const payload = res?.data ?? res ?? {};
  const items = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.data)
      ? payload.data
      : [];
  const normalizedItems = items.map((item: any) => normalizeFingerprint(item));
  const total = Number(payload?.total ?? payload?.count ?? normalizedItems.length);
  return { items: normalizedItems, total };
};

const formatDateTime = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
};

const formatId = (id?: string) => {
  if (!id) return '-';
  return id.length > 8 ? `${id.slice(0, 8)}...` : id;
};

const formatFingerprintName = (name?: string) => {
  if (!name) return '-';
  return name.length > 20 ? `${name.slice(0, 20)}...` : name;
};

const latestUpdatedAtDisplay = computed(() => {
  if (!data.value.length) return '-';
  const latestMs = data.value.reduce((max, item) => {
    const ms = item.updated_at ? new Date(item.updated_at).getTime() : 0;
    return ms > max ? ms : max;
  }, 0);
  if (!latestMs) return '-';
  return formatDateTime(new Date(latestMs).toISOString());
});

const fetchData = async () => {
  loading.value = true;
  try {
    const res: any = await listFingerprints({
      page: pagination.value.current,
      page_size: pagination.value.pageSize,
      keyword: keyword.value.trim(),
      sort_field: sortField.value || undefined,
      sort_order: sortOrder.value || undefined,
    });
    const parsed = parseFingerprintList(res);
    let nextItems = parsed.items;
    if (sortField.value === 'updated_at' && sortOrder.value) {
      nextItems = [...nextItems].sort((left, right) => {
        const leftTime = left.updated_at ? new Date(left.updated_at).getTime() : 0;
        const rightTime = right.updated_at ? new Date(right.updated_at).getTime() : 0;
        return sortOrder.value === 'ascend' ? leftTime - rightTime : rightTime - leftTime;
      });
    }
    data.value = nextItems;
    pagination.value.total = parsed.total;
  } catch (error) {
    console.error('Failed to fetch fingerprints', error);
    message.error('获取指纹列表失败');
  } finally {
    loading.value = false;
  }
};

const handleTableChange = (pag: any, filters: any, sorter: any) => {
  pagination.value.current = pag.current;
  pagination.value.pageSize = pag.pageSize;
  const sortInfo = Array.isArray(sorter) ? sorter[0] : sorter;
  if (sortInfo?.order) {
    sortField.value = sortInfo.columnKey === 'updated_at' ? 'updated_at' : '';
    sortOrder.value = sortInfo.order;
  } else {
    sortField.value = '';
    sortOrder.value = '';
  }
  fetchData();
};

const handleSearch = () => {
  pagination.value.current = 1;
  fetchData();
};

const clearSelection = () => {
  selectedRowKeys.value = [];
};

const getVisibleTags = (tags?: string[]) => (tags || []).slice(0, tagDisplayLimit);

const getHiddenTagCount = (tags?: string[]) => Math.max(0, (tags?.length || 0) - tagDisplayLimit);

const getTagTooltip = (tags?: string[]) => (tags || []).join(', ');

const truncateText = (value: string, limit = 120) => {
  if (!value) return '-';
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}...`;
};

const parseDslLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const parseTags = (value: string) =>
  value
    .replace(/，/g, ',')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

const parsePathLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const decodeFilename = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const getExportFilename = (headers: Record<string, any> | undefined) => {
  const fallback = `fingerprints-export-${new Date().toISOString().slice(0, 10)}.json`;
  const disposition = headers?.['content-disposition'] || headers?.['Content-Disposition'];
  if (!disposition || typeof disposition !== 'string') return fallback;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) return decodeFilename(utf8Match[1].replace(/"/g, ''));
  const normalMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (normalMatch?.[1]) return decodeFilename(normalMatch[1]);
  return fallback;
};

const handleExport = async () => {
  exportLoading.value = true;
  try {
    const response = await exportFingerprints(keyword.value);
    const blob = response.data;
    const fileName = getExportFilename(response.headers as Record<string, any>);
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(objectUrl);
    message.success('导出成功');
  } catch (error: any) {
    console.error('Export fingerprints failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导出失败');
  } finally {
    exportLoading.value = false;
  }
};

const handleImportFingerprints = async (options: any) => {
  const file = options?.file as File | undefined;
  if (!file) {
    message.error('未获取到导入文件');
    options?.onError?.(new Error('file is required'));
    return;
  }

  const filename = file.name.toLowerCase();
  if (!filename.endsWith('.yaml') && !filename.endsWith('.yml')) {
    message.warning('指纹导入仅支持 .yaml 或 .yml 文件');
    options?.onError?.(new Error('invalid file type'));
    return;
  }

  const formData = new FormData();
  formData.append('file', file);

  importLoading.value = true;
  try {
    const res: any = await importFingerprints(formData);
    message.success(res?.msg || '导入成功');
    options?.onSuccess?.(res);
    pagination.value.current = 1;
    await fetchData();
  } catch (error: any) {
    console.error('Import fingerprints failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导入失败');
    options?.onError?.(error);
  } finally {
    importLoading.value = false;
  }
};

const resetCreateForm = () => {
  createForm.name = '';
  createForm.tagsText = '';
  createForm.pathText = '';
  createForm.dslText = '';
};

const handleOpenCreateModal = () => {
  resetCreateForm();
  createModalVisible.value = true;
};

const handleCloseCreateModal = () => {
  createModalVisible.value = false;
  createSaving.value = false;
};

const handleCreate = async () => {
  const name = createForm.name.trim();
  const dsl = parseDslLines(createForm.dslText);
  const tags = parseTags(createForm.tagsText);
  const path = parsePathLines(createForm.pathText);

  if (!name) {
    message.warning('指纹名称不能为空');
    return;
  }
  if (!dsl.length) {
    message.warning('请至少填写一条 DSL 规则');
    return;
  }

  createSaving.value = true;
  try {
    await createFingerprint({
      name,
      dsl,
      tags: tags.length ? tags : undefined,
      path: path.length ? path : undefined,
    });
    message.success('新增指纹成功');
    createModalVisible.value = false;
    await fetchData();
  } catch (error: any) {
    console.error('Create fingerprint failed', error);
    message.error(error?.response?.data?.msg || error?.message || '新增失败');
  } finally {
    createSaving.value = false;
  }
};

const deleteById = async (id: string) => {
  await deleteFingerprint(id);
};

const handleBatchDelete = async () => {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选要删除的指纹');
    return;
  }

  batchDeleting.value = true;
  try {
    const ids = [...selectedRowKeys.value];
    const results = await Promise.allSettled(ids.map((id) => deleteById(id)));
    const successCount = results.filter((item) => item.status === 'fulfilled').length;
    const failCount = results.length - successCount;

    if (successCount > 0) {
      message.success(`已删除 ${successCount} 条指纹`);
    }
    if (failCount > 0) {
      message.warning(`${failCount} 条删除失败，请重试`);
    }

    selectedRowKeys.value = [];
    await fetchData();
  } catch (error: any) {
    console.error('Batch delete fingerprints failed', error);
    message.error(error?.response?.data?.msg || error?.message || '批量删除失败');
  } finally {
    batchDeleting.value = false;
  }
};

const loadDetailById = async (id: string) => {
  const res: any = await getFingerprintDetail(id);
  if (res?.code === 200 && res?.data) {
    detailData.value = normalizeFingerprint(res.data);
    return;
  }
  if (res?.id) {
    detailData.value = normalizeFingerprint(res);
    return;
  }
  if (res?.data?.id) {
    detailData.value = normalizeFingerprint(res.data);
    return;
  }
  throw new Error(res?.msg || '获取详情失败');
};

const applyDetailForm = () => {
  if (!detailData.value) return;
  detailForm.name = detailData.value.name || '';
  detailForm.dslText = (detailData.value.dsl || []).join('\n');
};

const handleOpenDetail = async (record: Fingerprint) => {
  if (!record?.id) {
    message.error('无效的指纹 ID');
    return;
  }

  detailModalVisible.value = true;
  detailLoading.value = true;
  detailData.value = null;

  try {
    await loadDetailById(record.id);
    applyDetailForm();
  } catch (error: any) {
    console.error('Failed to fetch fingerprint detail', error);
    message.error(error?.message || '获取指纹详情失败');
  } finally {
    detailLoading.value = false;
  }
};

const handleSaveDetail = async () => {
  if (!detailData.value?.id) return;

  const name = detailForm.name.trim();
  const dsl = parseDslLines(detailForm.dslText);

  if (!name) {
    message.warning('指纹名称不能为空');
    return;
  }
  if (!dsl.length) {
    message.warning('请至少填写一条 DSL 规则');
    return;
  }

  detailSaving.value = true;
  try {
    await updateFingerprint(detailData.value.id, { name, dsl });
    message.success('指纹更新成功');
    detailLoading.value = true;
    await loadDetailById(detailData.value.id);
    applyDetailForm();
    await fetchData();
  } catch (error: any) {
    console.error('Failed to update fingerprint', error);
    message.error(error?.response?.data?.msg || error?.message || '更新失败');
  } finally {
    detailSaving.value = false;
    detailLoading.value = false;
  }
};

const handleDeleteDetail = async () => {
  if (!detailData.value?.id) return;
  const currentId = detailData.value.id;
  detailDeleting.value = true;
  try {
    await deleteById(currentId);
    message.success('删除成功');
    detailModalVisible.value = false;
    detailData.value = null;
    selectedRowKeys.value = selectedRowKeys.value.filter((item) => item !== currentId);
    await fetchData();
  } catch (error: any) {
    console.error('Delete fingerprint detail failed', error);
    message.error(error?.response?.data?.msg || error?.message || '删除失败');
  } finally {
    detailDeleting.value = false;
  }
};

const handleCloseDetailModal = () => {
  detailSaving.value = false;
  detailDeleting.value = false;
};

onMounted(() => {
  fetchData();
});
</script>

<style lang="scss" scoped>
.fingerprint-layout {
  display: flex;
  flex-direction: column;
  height: 100%;

  .table-card {
    height: 100%;

    .table-header-toolbar {
      width: 100%;
      padding: 16px;
      border-bottom: 1px solid #e5edf8;
      background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
      display: flex;
      flex-direction: column;
      gap: 12px;

      .toolbar-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        flex-wrap: wrap;
      }

      .toolbar-title {
        min-width: 300px;

        .title-main {
          font-size: 16px;
          font-weight: 700;
          color: $text-color;
          line-height: 1.2;
        }

        .title-sub {
          margin-top: 4px;
          font-size: 12px;
          color: $text-color-secondary;
          line-height: 1.4;
        }
      }

      .toolbar-right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;

        .keyword-input {
          width: 320px;
        }
      }

      :deep(.ant-btn-default),
      :deep(.ant-input),
      :deep(.ant-input-affix-wrapper) {
        background: transparent;
        border-color: rgba($primary-color, 0.38);
        box-shadow: none;
      }

      :deep(.ant-input-affix-wrapper .ant-input) {
        background: transparent;
      }

      :deep(.ant-btn-default:hover),
      :deep(.ant-btn-default:focus),
      :deep(.ant-input:hover),
      :deep(.ant-input:focus),
      :deep(.ant-input-affix-wrapper:hover),
      :deep(.ant-input-affix-wrapper-focused) {
        background: transparent;
        border-color: rgba($primary-color, 0.55);
        box-shadow: none;
      }

      .latest-update-bar {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        width: fit-content;
        padding: 6px 10px;
        border: 1px solid #dbe6f5;
        background: #f5faff;
        font-size: 12px;
        color: $text-color-secondary;

        .label {
          font-weight: 500;
        }

        .value {
          color: $text-color;
          font-weight: 600;
        }
      }

      .table-selection-bar {
        width: 100%;
        padding: 8px 12px;
        border: 1px solid rgba($primary-color, 0.38);
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        color: $primary-600;
      }
    }

    .cyber-table {
      :deep(.ant-table-cell) {
        padding: 6px 8px !important;
      }

      .id-cell {
        display: inline-block;
        max-width: 100%;
        font-family: 'Monaco', monospace;
        font-size: 12px;
        color: $text-color-secondary;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .fingerprint-name {
        display: inline-block;
        max-width: 100%;
        color: #3182ce;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        &:hover {
          text-decoration: underline;
          color: #2b6cb0;
        }
      }

      .dsl-preview-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .table-tags {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-height: 24px;
      }

      .path-preview {
        display: inline-block;
        max-width: 100%;
        font-family: 'Monaco', monospace;
        font-size: 12px;
        color: $text-color-secondary;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .dsl-preview {
        display: inline-block;
        max-width: 560px;
        font-family: 'Monaco', monospace;
        font-size: 12px;
        color: $text-color-secondary;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      :deep(.ant-btn-link) {
        padding-inline: 0;
        height: auto;
        transition: color 0.2s ease;
      }

      :deep(.ant-tag) {
        margin-inline-end: 0;
        margin-bottom: 0;
      }

      :deep(.ant-space) {
        gap: 8px !important;
      }

      :deep(.ant-space-item) {
        display: inline-flex;
        align-items: center;
      }

      :deep(.ant-popover-open .ant-btn-link) {
        color: inherit;
      }
    }
  }
}

.fingerprint-detail-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .detail-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;

    .detail-action-group {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }

    .detail-action-btn {
      min-width: 92px;
      height: 34px;
      padding-inline: 14px;
      font-size: 13px;
      line-height: 1;
    }
  }

  .detail-title {
    font-size: 18px;
    font-weight: 600;
    color: $text-color;
    word-break: break-word;
  }

  .detail-descriptions {
    :deep(.ant-descriptions-item-content) {
      word-break: break-word;
    }
  }

  .detail-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;

    :deep(.ant-tag) {
      margin-inline-end: 0;
      margin-bottom: 0;
    }
  }

  .path-text {
    display: inline-block;
    max-width: 100%;
    font-family: 'Monaco', monospace;
    font-size: 12px;
    color: $text-color-secondary;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .detail-form-wrap {
    :deep(.ant-form-item) {
      margin-bottom: 10px;
    }
  }

  .readonly-text {
    min-height: 22px;
    color: $text-color;
    line-height: 1.6;
    word-break: break-word;
  }

  .detail-empty {
    text-align: center;
    color: $text-color-secondary;
    padding: 24px 0;
  }
}

.fingerprint-create-modal {
  .modal-actions {
    display: flex;
    justify-content: flex-end;
  }

  :deep(.ant-form-item) {
    margin-bottom: 10px;
  }
}

.table-page-fade-enter-active,
.table-page-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.table-page-fade-enter-from,
.table-page-fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

@media (max-width: 992px) {
  .fingerprint-layout {
    .table-card {
      .table-header-toolbar {
        .toolbar-right {
          width: 100%;

          .keyword-input {
            width: 100%;
          }
        }
      }
    }
  }
}
</style>

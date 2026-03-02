<template>
  <PageContainer>
    <div class="dictionary-layout">
      <aside class="filter-sidebar">
        <CyberCard title="字典分类" class="sidebar-card">
          <div class="sidebar-section">
            <div class="section-title-row">
              <div class="section-subtitle">分类筛选</div>
              <a-space class="section-actions" size="small">
                <a-button type="link" size="small" @click="openCreateCategoryModal">
                  新增
                </a-button>
                <a-button
                  v-if="selectedCategory"
                  type="link"
                  size="small"
                  @click="openRenameCategoryModal(selectedCategory)"
                >
                  重命名
                </a-button>
                <a-popconfirm
                  v-if="selectedCategory"
                  title="确认删除当前分类？"
                  ok-text="确认"
                  cancel-text="取消"
                  @confirm="handleDeleteCategory(selectedCategory)"
                >
                  <a-button type="link" size="small" danger :loading="categoryActionLoading">
                    删除
                  </a-button>
                </a-popconfirm>
              </a-space>
            </div>
            <a-menu
              :selected-keys="selectedCategoryMenuKeys"
              mode="inline"
              class="dictionary-menu"
              @click="handleCategoryMenuClick"
            >
              <a-menu-item :key="ALL_CATEGORY_KEY">全部字典</a-menu-item>
              <a-menu-item
                v-for="category in sortedCategoryOptions"
                :key="category"
              >
                <span class="category-menu-text">{{ category }}</span>
              </a-menu-item>
            </a-menu>
          </div>
        </CyberCard>
      </aside>

      <div class="main-content-panel">
        <CyberCard class="table-card" :body-style="{ padding: 0 }">
          <div class="table-header-toolbar">
            <div class="toolbar-top">
              <div class="toolbar-title">
                <div class="title-main">字典管理</div>
                <div class="title-sub">与后端实时对接，支持增删改查、分类管理、导入导出</div>
              </div>
              <div class="toolbar-right">
                <a-input
                  v-model:value="keyword"
                  placeholder="搜索字典名称、描述或内容"
                  allow-clear
                  class="keyword-input"
                  @pressEnter="handleSearch"
                />
                <a-button type="primary" @click="handleSearch">搜索</a-button>
                <a-button @click="handleReset">重置</a-button>
                <a-button :loading="exportLoading" @click="handleExport">
                  <template #icon><download-outlined /></template>
                  导出
                </a-button>
                <a-upload
                  :show-upload-list="false"
                  accept=".txt,text/plain"
                  :custom-request="handleImport"
                >
                  <a-button :loading="importLoading">
                    <template #icon><upload-outlined /></template>
                    上传
                  </a-button>
                </a-upload>
                <a-popconfirm
                  v-if="selectedRowKeys.length > 0"
                  title="确认删除选中的字典？"
                  ok-text="确认"
                  cancel-text="取消"
                  @confirm="handleBatchDelete"
                >
                  <a-button danger :loading="batchDeleting">
                    <template #icon><delete-outlined /></template>
                    删除
                  </a-button>
                </a-popconfirm>
                <a-button type="primary" ghost @click="openCreateDictionaryModal">
                  <template #icon><plus-outlined /></template>
                  新建字典
                </a-button>
              </div>
            </div>

            <div class="table-selection-bar" v-if="selectedRowKeys.length">
              <span>已选择 {{ selectedRowKeys.length }} 项</span>
              <a-button type="link" size="small" @click="clearSelection">清空选择</a-button>
            </div>
          </div>

          <transition name="category-table-fade" mode="out-in">
            <div :key="tableTransitionKey" class="category-table-wrap">
              <a-table
                :columns="tableColumns"
                :data-source="data"
                :row-key="getRowKey"
                :row-selection="rowSelection"
                :loading="loading"
                :pagination="pagination"
                :scroll="{ x: 980 }"
                @change="handleTableChange"
                @resizeColumn="handleResizeColumn"
                size="middle"
                class="cyber-table"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'name'">
                    <div class="dictionary-name" @click="openEditDictionaryModal(record)">
                      {{ record.name || '-' }}
                    </div>
                  </template>

                  <template v-else-if="column.key === 'category'">
                    <a-tag :color="getStableTagColor(record.category || '未分类')">
                      {{ record.category || '未分类' }}
                    </a-tag>
                  </template>

                  <template v-else-if="column.key === 'count'">
                    <span class="entry-count">{{ Number(record.count || 0).toLocaleString() }} 条</span>
                  </template>

                  <template v-else-if="column.key === 'description'">
                    <a-tooltip :title="record.description || '-'">
                      <span class="description-preview">{{ record.description || '-' }}</span>
                    </a-tooltip>
                  </template>

                  <template v-else-if="column.key === 'updated_at'">
                    <span>{{ formatDateTime(record.updated_at) }}</span>
                  </template>

                  <template v-else-if="column.key === 'action'">
                    <a-space>
                      <a-button type="link" size="small" @click="openEditDictionaryModal(record)">编辑</a-button>
                      <a-popconfirm
                        title="确认删除该字典？"
                        ok-text="确认"
                        cancel-text="取消"
                        @confirm="handleDeleteOne(record.id)"
                      >
                        <a-button type="link" size="small" danger>删除</a-button>
                      </a-popconfirm>
                    </a-space>
                  </template>
                </template>
              </a-table>
            </div>
          </transition>
        </CyberCard>
      </div>
    </div>

    <a-modal
      v-model:open="dictionaryModalVisible"
      :title="dictionaryModalMode === 'create' ? '新建字典' : '编辑字典'"
      width="860px"
      :confirm-loading="dictionarySaving"
      ok-text="保存"
      cancel-text="取消"
      @ok="handleSubmitDictionary"
      @cancel="handleCloseDictionaryModal"
      centered
    >
      <a-spin :spinning="dictionaryModalLoading">
        <div class="dictionary-modal">
          <a-form layout="vertical">
            <div class="dictionary-form-row">
              <a-form-item label="字典名称" required>
                <a-input
                  v-model:value="dictionaryForm.name"
                  allow-clear
                  placeholder="请输入字典名称"
                />
              </a-form-item>

              <a-form-item label="分类">
                <a-auto-complete
                  v-model:value="dictionaryForm.category"
                  :options="categoryAutoOptions"
                  allow-clear
                  placeholder="选择或输入分类"
                />
              </a-form-item>

              <a-form-item label="描述">
                <a-input
                  v-model:value="dictionaryForm.description"
                  allow-clear
                  placeholder="请输入字典描述（可选）"
                />
              </a-form-item>
            </div>

            <a-form-item label="内容（每行一条）" required>
              <a-textarea
                v-model:value="dictionaryForm.contentText"
                :rows="14"
                placeholder="每行一条字典内容"
              />
              <div class="dictionary-content-preview">预计 {{ dictionaryPreviewCount }} 条</div>
            </a-form-item>
          </a-form>
        </div>
      </a-spin>
    </a-modal>

    <a-modal
      v-model:open="categoryModalVisible"
      :title="categoryModalMode === 'create' ? '新增分类' : '重命名分类'"
      :confirm-loading="categorySubmitting"
      ok-text="保存"
      cancel-text="取消"
      @ok="handleSubmitCategoryModal"
      @cancel="handleCloseCategoryModal"
      centered
    >
      <a-form layout="vertical">
        <a-form-item
          label="分类名称"
          required
          :extra="categoryModalMode === 'create' ? '支持层级写法，例如 web/password/common' : undefined"
        >
          <a-input
            v-model:value="categoryFormName"
            allow-clear
            placeholder="请输入分类名称"
            @pressEnter="handleSubmitCategoryModal"
          />
        </a-form-item>
      </a-form>
    </a-modal>
  </PageContainer>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { message } from 'ant-design-vue';
import {
  DeleteOutlined,
  DownloadOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import {
  createDictionary,
  createDictionaryCategory,
  deleteDictionary,
  deleteDictionaryCategory,
  exportDictionaries,
  getDictionaryDetail,
  importDictionary,
  listDictionaries,
  listDictionaryCategories,
  updateDictionary,
  updateDictionaryCategory,
  type DictionarySavePayload,
} from '@/api/dictionary';
import { getStableTagColor } from '@/utils/tagColor';
import { useResizableTableColumns } from '@/utils/tableResizable';
import type { Dictionary } from '@/types/api';

interface DictionaryRow extends Dictionary {
  category: string;
  count: number;
  content_text: string;
  content: string[];
}

const ALL_CATEGORY_KEY = '__all__';
const loading = ref(false);
const importLoading = ref(false);
const exportLoading = ref(false);
const batchDeleting = ref(false);
const keyword = ref('');
const selectedRowKeys = ref<string[]>([]);
const selectedCategory = ref('');
const data = ref<DictionaryRow[]>([]);
const categoryOptions = ref<string[]>([]);
const categoryActionLoading = ref(false);

const dictionaryModalVisible = ref(false);
const dictionaryModalLoading = ref(false);
const dictionarySaving = ref(false);
const dictionaryModalMode = ref<'create' | 'edit'>('create');
const editingDictionaryId = ref('');
const dictionaryForm = reactive({
  name: '',
  category: '',
  description: '',
  contentText: '',
});

const categoryModalVisible = ref(false);
const categoryModalMode = ref<'create' | 'rename'>('create');
const categorySubmitting = ref(false);
const categoryOldName = ref('');
const categoryFormName = ref('');

const columns = [
  { title: '字典名称', dataIndex: 'name', key: 'name', minWidth: 240 },
  { title: '分类', dataIndex: 'category', key: 'category', width: 220 },
  { title: '条目数', dataIndex: 'count', key: 'count', width: 130 },
  { title: '描述', dataIndex: 'description', key: 'description', minWidth: 240 },
  { title: '最后更新', dataIndex: 'updated_at', key: 'updated_at', width: 190 },
  { title: '操作', key: 'action', width: 140, align: 'left' },
];
const { tableColumns, handleResizeColumn } = useResizableTableColumns(computed(() => columns));

const pagination = ref({
  current: 1,
  pageSize: 20,
  total: 0,
  showSizeChanger: true,
  showTotal: (total: number) => `共 ${total} 条`,
});

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  preserveSelectedRowKeys: true,
  onChange: (keys: (string | number)[]) => {
    selectedRowKeys.value = keys.map((item) => String(item));
  },
}));

const categoryAutoOptions = computed(() =>
  categoryOptions.value.map((item) => ({ value: item }))
);

const dictionaryPreviewCount = computed(() =>
  parseContentLines(dictionaryForm.contentText).length
);

const sortedCategoryOptions = computed(() => (
  [...categoryOptions.value].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
));

const selectedCategoryMenuKeys = computed(() => [
  selectedCategory.value || ALL_CATEGORY_KEY,
]);
const tableTransitionKey = computed(() =>
  `${selectedCategory.value || ALL_CATEGORY_KEY}-${pagination.value.current}-${pagination.value.pageSize}`
);

const getRowKey = (record: DictionaryRow) => record.id;

const pad = (value: number) => String(value).padStart(2, '0');

const formatDateTime = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const normalizeCategory = (value: unknown) =>
  String(value ?? '')
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0)
    .join('/');

const parseContentLines = (value: unknown) =>
  String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const isPlainObject = (value: unknown): value is Record<string, any> => (
  !!value && typeof value === 'object' && !Array.isArray(value)
);

const unwrapApiData = (res: any) => {
  const payload = res?.data ?? res ?? {};
  if (isPlainObject(payload) && payload.data !== undefined) {
    return payload.data;
  }
  return payload;
};

const normalizeDictionary = (raw: any): DictionaryRow => {
  const contentFromArray = Array.isArray(raw?.content)
    ? raw.content
      .map((item: unknown) => String(item ?? '').trim())
      .filter((item: string) => item.length > 0)
    : [];
  const contentFromString = typeof raw?.content === 'string'
    ? parseContentLines(raw.content)
    : [];
  const contentFromText = parseContentLines(raw?.content_text || '');
  const content = contentFromArray.length
    ? contentFromArray
    : contentFromString.length
      ? contentFromString
      : contentFromText;
  const contentText = typeof raw?.content_text === 'string' && raw.content_text.trim()
    ? raw.content_text
    : content.join('\n');
  const category = normalizeCategory(raw?.category ?? raw?.type);
  const count = Number(raw?.count);

  return {
    id: String(raw?.id ?? ''),
    name: typeof raw?.name === 'string' ? raw.name : '',
    category,
    type: category,
    description: typeof raw?.description === 'string' ? raw.description : '',
    content,
    content_text: contentText,
    count: Number.isFinite(count) && count >= 0 ? count : content.length,
    created_at: String(raw?.created_at ?? ''),
    updated_at: String(raw?.updated_at ?? raw?.created_at ?? ''),
  };
};

const parseDictionaryList = (res: any) => {
  const payload = unwrapApiData(res);
  const dataBlock = isPlainObject(payload) ? payload : {};
  let rawItems: any[] = [];

  if (Array.isArray(payload)) rawItems = payload;
  else if (Array.isArray(dataBlock?.data)) rawItems = dataBlock.data;
  else if (Array.isArray(dataBlock?.items)) rawItems = dataBlock.items;
  else if (Array.isArray(dataBlock?.list)) rawItems = dataBlock.list;

  const items = rawItems.map((item) => normalizeDictionary(item));
  const total = Number(dataBlock?.total ?? dataBlock?.count ?? items.length) || items.length;

  return { items, total };
};

const parseCategoryList = (res: any): string[] => {
  const payload = unwrapApiData(res);
  const dataBlock = isPlainObject(payload) ? payload : {};
  const rawItems = Array.isArray(dataBlock?.items)
    ? dataBlock.items
    : Array.isArray(payload)
      ? payload
      : [];

  return rawItems
    .map((item: unknown) => normalizeCategory(item))
    .filter((item: string) => item.length > 0);
};

const applyCategoryOptions = (items: string[]) => {
  const merged = [
    selectedCategory.value,
    dictionaryForm.category,
    ...items,
  ]
    .map((item) => normalizeCategory(item))
    .filter((item) => item.length > 0);
  categoryOptions.value = Array.from(new Set(merged));
};

const mergeCategoryOptionsFromRows = (rows: DictionaryRow[]) => {
  const items = rows
    .map((item) => normalizeCategory(item.category || item.type))
    .filter((item) => item.length > 0);
  applyCategoryOptions([...categoryOptions.value, ...items]);
};

const fetchCategories = async () => {
  try {
    const res: any = await listDictionaryCategories('');
    applyCategoryOptions(parseCategoryList(res));
  } catch (error) {
    console.error('Failed to fetch dictionary categories', error);
  }
};

const fetchData = async () => {
  loading.value = true;
  try {
    const params = {
      page: pagination.value.current,
      page_size: pagination.value.pageSize,
      keyword: keyword.value.trim() || undefined,
      category: selectedCategory.value || undefined,
    };
    const res: any = await listDictionaries(params);
    const parsed = parseDictionaryList(res);
    data.value = parsed.items;
    pagination.value.total = parsed.total;
    mergeCategoryOptionsFromRows(parsed.items);
  } catch (error: any) {
    console.error('Failed to fetch dictionaries', error);
    message.error(error?.response?.data?.msg || error?.message || '获取字典列表失败');
  } finally {
    loading.value = false;
  }
};

const handleTableChange = (pag: any) => {
  pagination.value.current = pag.current;
  pagination.value.pageSize = pag.pageSize;
  fetchData();
};

const handleSearch = () => {
  pagination.value.current = 1;
  fetchData();
};

const handleReset = () => {
  keyword.value = '';
  selectedCategory.value = '';
  pagination.value.current = 1;
  fetchData();
};

const clearSelection = () => {
  selectedRowKeys.value = [];
};

const buildDictionarySavePayload = (): DictionarySavePayload | null => {
  const name = dictionaryForm.name.trim();
  const category = normalizeCategory(dictionaryForm.category);
  const contentLines = parseContentLines(dictionaryForm.contentText);
  const contentText = contentLines.join('\n');
  if (!name) {
    message.warning('字典名称不能为空');
    return null;
  }
  if (!contentLines.length) {
    message.warning('字典内容不能为空');
    return null;
  }
  return {
    name,
    category: category || undefined,
    type: category || undefined,
    description: dictionaryForm.description.trim() || undefined,
    content_text: contentText,
  };
};

const fillDictionaryForm = (item: DictionaryRow) => {
  dictionaryForm.name = item.name || '';
  dictionaryForm.category = normalizeCategory(item.category || item.type);
  dictionaryForm.description = item.description || '';
  dictionaryForm.contentText = item.content_text || '';
};

const resetDictionaryForm = () => {
  dictionaryForm.name = '';
  dictionaryForm.category = selectedCategory.value || '';
  dictionaryForm.description = '';
  dictionaryForm.contentText = '';
};

const openCreateDictionaryModal = () => {
  dictionaryModalMode.value = 'create';
  editingDictionaryId.value = '';
  resetDictionaryForm();
  dictionaryModalLoading.value = false;
  dictionaryModalVisible.value = true;
};

const openEditDictionaryModal = async (record: DictionaryRow) => {
  if (!record?.id) return;
  dictionaryModalMode.value = 'edit';
  editingDictionaryId.value = record.id;
  dictionaryModalVisible.value = true;
  dictionaryModalLoading.value = true;
  fillDictionaryForm(record);

  try {
    const res: any = await getDictionaryDetail(record.id);
    const detailRaw = unwrapApiData(res);
    fillDictionaryForm(normalizeDictionary(detailRaw));
  } catch (error: any) {
    console.error('Failed to fetch dictionary detail', error);
    message.warning('获取详情失败，已回退到列表数据');
  } finally {
    dictionaryModalLoading.value = false;
  }
};

const handleCloseDictionaryModal = () => {
  dictionaryModalLoading.value = false;
  dictionarySaving.value = false;
};

const handleSubmitDictionary = async () => {
  const payload = buildDictionarySavePayload();
  if (!payload) return;

  dictionarySaving.value = true;
  try {
    if (dictionaryModalMode.value === 'create') {
      const res: any = await createDictionary(payload);
      message.success(res?.msg || '字典创建成功');
    } else if (editingDictionaryId.value) {
      const res: any = await updateDictionary(editingDictionaryId.value, payload);
      message.success(res?.msg || '字典更新成功');
    }
    dictionaryModalVisible.value = false;
    await fetchCategories();
    await fetchData();
  } catch (error: any) {
    console.error('Save dictionary failed', error);
    message.error(error?.response?.data?.msg || error?.message || '保存失败');
  } finally {
    dictionarySaving.value = false;
  }
};

const handleDeleteOne = async (id: string) => {
  if (!id) return;
  try {
    const res: any = await deleteDictionary(id);
    message.success(res?.msg || '删除成功');
    selectedRowKeys.value = selectedRowKeys.value.filter((item) => item !== id);
    await fetchData();
  } catch (error: any) {
    console.error('Delete dictionary failed', error);
    message.error(error?.response?.data?.msg || error?.message || '删除失败');
  }
};

const handleBatchDelete = async () => {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选要删除的字典');
    return;
  }

  batchDeleting.value = true;
  try {
    const ids = [...selectedRowKeys.value];
    const results = await Promise.allSettled(ids.map((id) => deleteDictionary(id)));
    const successCount = results.filter((item) => item.status === 'fulfilled').length;
    const failCount = results.length - successCount;

    if (successCount > 0) message.success(`已删除 ${successCount} 条字典`);
    if (failCount > 0) message.warning(`${failCount} 条删除失败，请重试`);

    selectedRowKeys.value = [];
    await fetchData();
  } catch (error: any) {
    console.error('Batch delete dictionaries failed', error);
    message.error(error?.response?.data?.msg || error?.message || '批量删除失败');
  } finally {
    batchDeleting.value = false;
  }
};

const decodeFilename = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const getExportFilename = (headers: Record<string, any> | undefined) => {
  const fallback = `dictionaries-export-${new Date().toISOString().slice(0, 10)}.json`;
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
    const response = await exportDictionaries({
      keyword: keyword.value.trim() || undefined,
      category: selectedCategory.value || undefined,
    });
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
    console.error('Export dictionaries failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导出失败');
  } finally {
    exportLoading.value = false;
  }
};

const handleImport = async (options: any) => {
  const file = options?.file as File | undefined;
  if (!file) {
    message.error('未获取到导入文件');
    options?.onError?.(new Error('file is required'));
    return;
  }
  if (!file.name.toLowerCase().endsWith('.txt')) {
    message.warning('字典导入仅支持 .txt 文件');
    options?.onError?.(new Error('invalid file type'));
    return;
  }

  const formData = new FormData();
  formData.append('file', file);
  if (selectedCategory.value) {
    formData.append('category', selectedCategory.value);
    formData.append('type', selectedCategory.value);
  }

  importLoading.value = true;
  try {
    const res: any = await importDictionary(formData);
    message.success(res?.msg || '导入成功');
    options?.onSuccess?.(res);
    pagination.value.current = 1;
    await fetchCategories();
    await fetchData();
  } catch (error: any) {
    console.error('Import dictionary failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导入失败');
    options?.onError?.(error);
  } finally {
    importLoading.value = false;
  }
};

const pathHasPrefix = (targetPath: string, basePath: string) => {
  const target = normalizeCategory(targetPath);
  const base = normalizeCategory(basePath);
  if (!target || !base) return false;
  return target === base || target.startsWith(`${base}/`);
};

const replacePathPrefix = (targetPath: string, oldPath: string, newPath: string) => {
  const target = normalizeCategory(targetPath);
  const oldValue = normalizeCategory(oldPath);
  const nextValue = normalizeCategory(newPath);
  if (!target || !oldValue || !nextValue) return target;
  if (target === oldValue) return nextValue;
  if (target.startsWith(`${oldValue}/`)) {
    return `${nextValue}${target.slice(oldValue.length)}`;
  }
  return target;
};

const openCreateCategoryModal = () => {
  categoryModalMode.value = 'create';
  categoryOldName.value = '';
  categoryFormName.value = '';
  categoryModalVisible.value = true;
};

const openRenameCategoryModal = (path: string) => {
  categoryModalMode.value = 'rename';
  categoryOldName.value = normalizeCategory(path);
  categoryFormName.value = normalizeCategory(path);
  categoryModalVisible.value = true;
};

const handleCloseCategoryModal = () => {
  categorySubmitting.value = false;
};

const handleSubmitCategoryModal = async () => {
  if (categorySubmitting.value) return;
  const name = normalizeCategory(categoryFormName.value);
  if (!name) {
    message.warning('分类名称不能为空');
    return;
  }

  categorySubmitting.value = true;
  try {
    if (categoryModalMode.value === 'create') {
      const res: any = await createDictionaryCategory(name);
      message.success(res?.msg || '分类创建成功');
    } else {
      const oldName = normalizeCategory(categoryOldName.value);
      if (!oldName) {
        message.warning('旧分类名称无效');
        return;
      }
      if (oldName === name) {
        categoryModalVisible.value = false;
        return;
      }
      const res: any = await updateDictionaryCategory(oldName, name);
      message.success(res?.msg || '分类重命名成功');

      if (pathHasPrefix(selectedCategory.value, oldName)) {
        selectedCategory.value = replacePathPrefix(selectedCategory.value, oldName, name);
      }
      if (pathHasPrefix(dictionaryForm.category, oldName)) {
        dictionaryForm.category = replacePathPrefix(dictionaryForm.category, oldName, name);
      }
    }

    categoryModalVisible.value = false;
    await fetchCategories();
    await fetchData();
  } catch (error: any) {
    console.error('Save dictionary category failed', error);
    message.error(error?.response?.data?.msg || error?.message || '分类保存失败');
  } finally {
    categorySubmitting.value = false;
  }
};

const handleDeleteCategory = async (path: string) => {
  const normalizedPath = normalizeCategory(path);
  if (!normalizedPath || categoryActionLoading.value) return;
  categoryActionLoading.value = true;
  try {
    const res: any = await deleteDictionaryCategory(normalizedPath);
    message.success(res?.msg || '分类删除成功');

    if (pathHasPrefix(selectedCategory.value, normalizedPath)) {
      selectedCategory.value = '';
    }
    if (pathHasPrefix(dictionaryForm.category, normalizedPath)) {
      dictionaryForm.category = '';
    }

    await fetchCategories();
    await fetchData();
  } catch (error: any) {
    console.error('Delete dictionary category failed', error);
    message.error(error?.response?.data?.msg || error?.message || '分类删除失败');
  } finally {
    categoryActionLoading.value = false;
  }
};

const handleCategoryMenuClick = ({ key }: { key: string }) => {
  const next = key === ALL_CATEGORY_KEY ? '' : normalizeCategory(key);
  if (next === selectedCategory.value) return;
  selectedCategory.value = next;
  pagination.value.current = 1;
  fetchData();
};

onMounted(() => {
  const init = async () => {
    await fetchCategories();
    await fetchData();
  };
  init();
});
</script>

<style lang="scss" scoped>
.dictionary-layout {
  display: flex;
  gap: 20px;
  height: 100%;
  align-items: flex-start;

  .filter-sidebar {
    width: 280px;
    flex-shrink: 0;

    .sidebar-card {
      :deep(.card-body) {
        padding: 16px;
      }

      .sidebar-section {
        .section-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 12px;

          .section-subtitle {
            margin-bottom: 0;
          }

          .section-actions {
            :deep(.ant-btn-link) {
              padding-inline: 0;
              height: auto;
              font-size: 12px;
              line-height: 1.2;
            }
          }
        }

        .section-subtitle {
          font-size: 13px;
          font-weight: 600;
          color: $text-color;
          margin-bottom: 12px;
          display: flex;
          align-items: center;

          &::before {
            content: '';
            width: 3px;
            height: 14px;
            background: $primary-color;
            margin-right: 8px;
            border-radius: 2px;
          }
        }
      }

      .dictionary-menu {
        border-right: none !important;
        background: transparent;
        max-height: 380px;
        overflow: auto;

        :deep(.ant-menu-item) {
          margin: 0 0 6px;
          border-radius: 5px;
          border: 1px solid transparent;
          height: 34px;
          line-height: 1;
          display: flex;
          align-items: center;
          padding-inline: 10px !important;
          background: transparent !important;
        }

        :deep(.ant-menu-item:hover),
        :deep(.ant-menu-item-active) {
          background: transparent !important;
        }

        :deep(.ant-menu-item-selected) {
          background: transparent !important;
          border: 1px solid rgba($primary-color, 0.3);
          color: $primary-color;
        }

        :deep(.ant-menu-item-selected::after) {
          border-inline-end: none !important;
        }

        .category-menu-text {
          display: block;
          width: 100%;
          line-height: 1.3;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
    }
  }

  .main-content-panel {
    flex: 1;
    min-width: 0;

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
          min-width: 320px;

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

        .dictionary-name {
          color: #3182ce;
          font-weight: 500;
          cursor: pointer;

          &:hover {
            text-decoration: underline;
            color: #2b6cb0;
          }
        }

        .entry-count {
          font-weight: 500;
          color: $text-color;
        }

        .description-preview {
          display: inline-block;
          max-width: 260px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: $text-color-secondary;
        }

        :deep(.ant-tag) {
          margin-inline-end: 0;
          margin-bottom: 0;
        }
      }
    }
  }
}

.dictionary-modal {
  .dictionary-form-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .dictionary-content-preview {
    margin-top: 8px;
    font-size: 12px;
    color: $text-color-secondary;
  }

  :deep(.ant-form-item) {
    margin-bottom: 10px;
  }
}

.category-table-fade-enter-active,
.category-table-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.category-table-fade-enter-from,
.category-table-fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

@media (max-width: 1400px) {
  .dictionary-layout {
    .main-content-panel {
      .table-card {
        .table-header-toolbar {
          .toolbar-right {
            .keyword-input {
              width: 280px;
            }
          }
        }
      }
    }
  }
}

@media (max-width: 1100px) {
  .dictionary-layout {
    flex-direction: column;

    .filter-sidebar {
      width: 100%;
    }

    .main-content-panel {
      width: 100%;

      .table-card {
        .table-header-toolbar {
          .toolbar-title {
            min-width: 0;
            width: 100%;
          }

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

  .dictionary-modal {
    .dictionary-form-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
    }
  }
}
</style>

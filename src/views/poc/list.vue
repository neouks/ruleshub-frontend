<template>
  <PageContainer>
    <div class="poc-layout">
      <!-- Left Sidebar for Filters: Redesigned for visual hierarchy -->
      <aside class="filter-sidebar">
        <CyberCard title="资产过滤" class="sidebar-card">
          <div class="sidebar-section">
            <div class="section-subtitle">POC等级</div>
            <div class="tag-rank">
              <div v-for="item in severityStatsView" :key="item.value" class="tag-rank-item">
                <a-checkbox
                  class="tag-checkbox"
                  :checked="selectedSeverity.includes(item.value)"
                  @change="handleSeverityToggle(item.value)"
                >
                  <span class="severity-label">{{ item.label }}</span>
                </a-checkbox>
                <span class="tag-count">{{ item.count }}</span>
              </div>
            </div>
          </div>

          <a-divider />

          <div class="sidebar-section">
            <div class="section-subtitle">Top Tags</div>
            <div class="tag-rank">
              <div v-for="item in tagStatsView" :key="item.tag" class="tag-rank-item">
                <a-checkbox
                  class="tag-checkbox"
                  :checked="selectedTags.includes(item.tag)"
                  @change="handleTagToggle(item.tag)"
                >
                  <a-tag class="sidebar-tag" :color="getStableTagColor(item.tag)">{{ item.tag }}</a-tag>
                </a-checkbox>
                <span class="tag-count">{{ item.count }}</span>
              </div>
            </div>
          </div>

          <a-divider />

          <div class="sidebar-section">
            <div class="section-subtitle">分类筛选</div>
            <div class="category-tree-panel">
              <div class="category-tree-toolbar">
                <span class="category-tree-current">{{ categoryFilter || '全部分类' }}</span>
                <a-button type="link" size="small" @click="clearCategoryFilter">清空</a-button>
              </div>
              <a-tree
                class="category-filter-tree"
                block-node
                :tree-data="categoryFilterTreeData"
                :selected-keys="categoryTreeSelectedKeys"
                :expanded-keys="categoryTreeExpandedKeys"
                :auto-expand-parent="categoryTreeAutoExpandParent"
                @select="handleCategoryTreeSelect"
                @expand="handleCategoryTreeExpand"
              />
            </div>
          </div>

          <a-divider />

          <div class="sidebar-section">
            <div class="section-subtitle">Top Tags 分布</div>
            <div class="mini-chart-wrapper">
              <div ref="tagsPieChartRef" class="mini-chart-container"></div>
              <div v-if="isTagsChartEmpty" class="mini-chart-empty">暂无分布数据</div>
            </div>
          </div>
        </CyberCard>
      </aside>

      <!-- Right Main Content -->
      <div class="main-content-panel">
        <CyberCard class="table-container-card">
          <div class="table-header-toolbar">
            <div class="toolbar-top">
              <div class="toolbar-title">
                <div class="title-main">POC检索</div>
                <div class="title-sub">统一筛选入口，支持关键词、标签、来源、风险等级与时间范围查询</div>
              </div>
              <div class="toolbar-right">
                <a-button type="text" class="collapse-toggle" @click="toggleSearchPanel">
                  <template #icon>
                    <up-outlined v-if="searchExpanded" />
                    <down-outlined v-else />
                  </template>
                  {{ searchExpanded ? '收起筛选' : '展开筛选' }}
                </a-button>
                <a-tooltip title="重置筛选条件">
                  <a-button
                    class="toolbar-icon-btn"
                    :class="{ 'toolbar-icon-btn--animating': refreshBtnAnimating }"
                    @click="handleToolbarRefresh"
                  >
                    <template #icon><reload-outlined /></template>
                  </a-button>
                </a-tooltip>
                <a-button :loading="exportLoading" @click="handleExport">
                  <template #icon><download-outlined /></template>
                  导出
                </a-button>
                <a-upload
                  :show-upload-list="false"
                  accept=".zip,application/zip"
                  :custom-request="handleImportPocs"
                >
                  <a-button :loading="importLoading">
                    <template #icon><upload-outlined /></template>
                    导入
                  </a-button>
                </a-upload>
                <a-popconfirm
                  v-if="selectedRowKeys.length > 0"
                  title="确认删除选中的 POC？"
                  ok-text="确认"
                  cancel-text="取消"
                  @confirm="handleBatchDelete"
                >
                  <a-button danger size="middle" :loading="batchDeleting">
                    <template #icon><delete-outlined /></template>
                    删除
                  </a-button>
                </a-popconfirm>
                <a-button type="primary" ghost @click="openCreateModal">
                  <template #icon><plus-outlined /></template>
                  提交 POC
                </a-button>
              </div>
            </div>

            <transition name="search-panel">
              <div v-show="searchExpanded" class="search-panel">
                <a-form layout="vertical" class="search-form">
                  <div class="search-grid">
                    <a-form-item label="关键词" class="search-item keyword">
                      <a-input
                        v-model:value="keyword"
                        placeholder="输入POC名称或模板 ID"
                        allow-clear
                        @pressEnter="handleSearch"
                      />
                    </a-form-item>
                    <a-form-item label="内容片段" class="search-item content">
                      <a-input
                        v-model:value="content"
                        placeholder="输入 YAML 关键内容"
                        allow-clear
                        @pressEnter="handleSearch"
                      />
                    </a-form-item>
                    <a-form-item label="Tags" class="search-item tags">
                      <a-select
                        v-model:value="selectedTags"
                        mode="tags"
                        allow-clear
                        placeholder="选择或输入 Tags"
                        :token-separators="[',']"
                      >
                        <a-select-option v-for="tag in topTags" :key="tag" :value="tag">
                          {{ tag }}
                        </a-select-option>
                      </a-select>
                    </a-form-item>
                    <a-form-item label="来源" class="search-item source">
                      <a-select
                        v-model:value="sourceFilter"
                        allow-clear
                        placeholder="选择来源"
                      >
                        <a-select-option v-for="source in sourceOptions" :key="source" :value="source">
                          {{ source }}
                        </a-select-option>
                      </a-select>
                    </a-form-item>
                    <a-form-item label="风险等级" class="search-item severity">
                      <a-select
                        class="severity-select"
                        v-model:value="selectedSeverity"
                        mode="multiple"
                        allow-clear
                        placeholder="选择风险等级"
                      >
                        <a-select-option v-for="sev in severities" :key="sev.value" :value="sev.value">
                          {{ sev.label }}
                        </a-select-option>
                      </a-select>
                    </a-form-item>
                    <a-form-item label="时间范围" class="search-item time">
                      <a-range-picker v-model:value="dateRange" class="date-range-inline" />
                    </a-form-item>
                  </div>
                  <div class="search-footer">
                    <a-space>
                      <a-button type="primary" @click="handleSearch">搜索</a-button>
                      <a-button @click="handleReset">重置</a-button>
                    </a-space>
                  </div>
                </a-form>
              </div>
            </transition>

            <div class="table-selection-bar" v-if="selectedRowKeys.length">
              <span>已选择 {{ selectedRowKeys.length }} 项</span>
              <a-button type="link" size="small" @click="clearSelection">清空选择</a-button>
            </div>
          </div>
          
          <!-- Table -->
          <transition name="table-page-fade" mode="out-in">
            <div :key="tablePageTransitionKey">
              <a-table
                :columns="tableColumns"
                :data-source="data"
                :row-key="getRowKey"
                :row-selection="rowSelection"
                :loading="loading"
                :pagination="pagination"
                @change="handleTableChange"
                @resizeColumn="handleResizeColumn"
                size="middle"
                class="cyber-table-scroll"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'id'">
                    <span class="id-cell" :title="record.id">{{ formatId(record.id) }}</span>
                  </template>
                  <template v-else-if="column.key === 'name'">
                    <div class="poc-identity">
                      <div class="primary-name" @click="handleDetail(record)">{{ record.info.name }}</div>
                    </div>
                  </template>
                  <template v-else-if="column.key === 'severity'">
                    <div class="severity-badge" :class="record.info.severity">
                      <span class="badge-dot"></span>
                      {{ getSeverityText(record.info.severity) }}
                    </div>
                  </template>
                  <template v-else-if="column.key === 'tags'">
                    <div class="tags-cell">
                      <a-tag
                        v-for="(tag, index) in getVisibleTags(record.info?.tags)"
                        :key="`${tag}-${index}`"
                        :color="getStableTagColor(tag)"
                        class="table-filter-tag"
                        @click="handleTableTagFilter(tag)"
                      >
                        {{ tag }}
                      </a-tag>
                      <a-tooltip v-if="getHiddenTagCount(record.info?.tags)" :title="getTagTooltip(record.info?.tags)">
                        <a-tag>
                          +{{ getHiddenTagCount(record.info?.tags) }}
                        </a-tag>
                      </a-tooltip>
                      <span v-if="!record.info?.tags?.length" class="tags-empty">-</span>
                    </div>
                  </template>
                </template>
              </a-table>
            </div>
          </transition>
        </CyberCard>
      </div>
    </div>

    <!-- POC Detail Modal -->
    <a-modal
      v-model:open="detailModalVisible"
      title="POC 详情"
      width="1480px"
      :footer="null"
      :body-style="{ padding: '32px 36px 36px' }"
      @cancel="handleCloseDetailModal"
      centered
    >
      <div class="poc-detail-modal">
        <a-spin v-if="detailLoading" size="large" />
        <template v-else-if="detailData">
          <div class="detail-header">
            <div class="detail-title-row">
              <div class="detail-title">{{ detailEditing ? detailEditFields.name || '未命名POC' : detailData.info?.name }}</div>
              <a-space class="detail-action-group" size="middle">
                <template v-if="!detailEditing">
                  <a-button class="detail-action-btn" size="middle" @click="openDetailEdit">编辑</a-button>
                  <a-popconfirm
                    title="确认删除该 POC？"
                    ok-text="确认"
                    cancel-text="取消"
                    @confirm="handleDeleteDetailPoc"
                  >
                    <a-button class="detail-action-btn" danger size="middle" :loading="detailDeleting">删除</a-button>
                  </a-popconfirm>
                  <a-button class="detail-action-btn" size="middle" @click="handleOpenInNewTab">在新页打开</a-button>
                </template>
                <template v-else>
                  <a-button class="detail-action-btn" size="middle" @click="cancelDetailEdit">取消</a-button>
                  <a-button class="detail-action-btn" type="primary" size="middle" :loading="detailEditSaving" @click="handleDetailEditSave">保存修改</a-button>
                </template>
              </a-space>
            </div>
            <div class="detail-tags">
              <a-tag :color="getSeverityTagColor(detailCurrentSeverity)">
                {{ getSeverityText(detailCurrentSeverity || '') }}
              </a-tag>
              <a-tag
                v-for="(tag, index) in detailData.info?.tags || []"
                :key="`${tag}-${index}`"
                :color="getStableTagColor(tag)"
              >
                {{ tag }}
              </a-tag>
            </div>
          </div>
          <div class="detail-grid">
            <div class="detail-left">
              <a-descriptions bordered :column="1" size="small" class="inline-edit-descriptions">
                <a-descriptions-item label="模板 ID">
                  <span>{{ detailEditing ? detailEditFields.templateId || '-' : detailData.template_id }}</span>
                </a-descriptions-item>
                <a-descriptions-item label="POC名称">
                  <span>{{ detailEditing ? detailEditFields.name || '未命名POC' : detailData.info?.name }}</span>
                </a-descriptions-item>
                <a-descriptions-item label="作者">
                  <span>{{ detailEditing ? detailEditFields.author || '-' : detailData.info?.author || '-' }}</span>
                </a-descriptions-item>
                <a-descriptions-item label="风险等级">
                  <span>{{ getSeverityText(detailCurrentSeverity || 'unknown') }}</span>
                </a-descriptions-item>
                <a-descriptions-item label="创建时间">{{ detailData.created_at }}</a-descriptions-item>
                <a-descriptions-item label="更新时间">{{ detailData.updated_at }}</a-descriptions-item>
              </a-descriptions>
              <div class="detail-desc">
                <div class="detail-section-title">POC描述</div>
                <p>{{ detailCurrentDescription || '暂无描述' }}</p>
                <div class="detail-references">
                  <div class="detail-section-title">参考链接</div>
                  <ul v-if="detailCurrentReferences.length">
                    <li v-for="ref in detailCurrentReferences" :key="ref">
                      <a :href="ref" target="_blank">{{ ref }}</a>
                    </li>
                  </ul>
                  <p v-else class="detail-empty-reference">{{ detailEditing ? '-' : '暂无参考链接' }}</p>
                </div>
              </div>
            </div>
            <div class="detail-right">
              <CodeViewer
                v-if="detailEditing"
                v-model="detailEditSource"
                :readonly="false"
                class="detail-code-editor detail-code-editor--editing"
              />
              <CodeViewer v-else :content="detailData.raw_content" class="detail-code-editor" />
            </div>
          </div>
        </template>
        <div v-else class="detail-empty">未找到该POC信息</div>
      </div>
    </a-modal>

    <a-modal
      v-model:open="createModalVisible"
      title="提交 POC"
      width="960px"
      centered
      :confirm-loading="creatingPoc"
      ok-text="提交"
      cancel-text="取消"
      @ok="handleCreatePoc"
    >
      <div class="create-poc-modal">
        <a-form layout="vertical" class="create-poc-form">
          <a-form-item label="分类">
            <a-cascader
              v-model:value="createPocCategoryPath"
              v-model:open="createCategoryCascaderOpen"
              :options="categoryCreateCascaderOptions"
              allow-clear
              show-search
              :loading="categoryLoading || creatingCategory"
              :change-on-select="true"
              popup-class-name="create-category-cascader-popup"
              placeholder="选择已有分类或点击末尾“+ 新增分类”"
              @change="handleCreateCategoryChange"
              @dropdownVisibleChange="handleCreateCategoryDropdownVisibleChange"
            />
          </a-form-item>
        </a-form>
        <div class="create-poc-hint">源码编辑模式：请直接编辑 YAML 源码后提交。</div>
        <CodeViewer v-model="createPocContent" :readonly="false" class="create-code-editor" />
      </div>
    </a-modal>

  </PageContainer>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick, computed, reactive, watch, h } from 'vue';
import { useRouter } from 'vue-router';
import { Chart } from '@antv/g2';
import { message, Popconfirm } from 'ant-design-vue';
import { DownloadOutlined, PlusOutlined, UpOutlined, DownOutlined, DeleteOutlined, UploadOutlined, EditOutlined, ReloadOutlined } from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import CodeViewer from '@/components/CodeViewer.vue';
import { getDashboardStats } from '@/api/dashboard';
import { createPoc, createPocCategory as createPocCategoryApi, updatePocCategory as updatePocCategoryApi, deletePocCategory as deletePocCategoryApi, listPocCategories, listPocs, getPocDetail, updatePoc, deletePoc } from '@/api/poc';
import { exportPocs, importPocs } from '@/api/transfer';
import { createEditableFieldsFromPoc, createEmptyPocEditableFields, extractEditableFieldsFromSource, type PocEditableFields } from '@/utils/pocInlineEdit';
import { useResizableTableColumns } from '@/utils/tableResizable';
import { getStableTagColor } from '@/utils/tagColor';
import type { POC, PocTagStat, PocSeverityStat } from '@/types/api';

const selectedSeverity = ref<string[]>([]);
const selectedTags = ref<string[]>([]);
const dateRange = ref<any[]>([]);
const loading = ref(false);
const topTags = ref<string[]>([]);
const tagStats = ref<PocTagStat[]>([]);
const sourceOptions = ref<string[]>([]);
const keyword = ref('');
const content = ref('');
const sourceFilter = ref('');
const categoryFilter = ref('');
const categoryFilterPath = ref<string[]>([]);
const categoryTreeExpandedKeys = ref<string[]>([]);
const categoryTreeAutoExpandParent = ref(false);
const sortField = ref('');
const sortOrder = ref('');
const searchExpanded = ref(false);
const exportLoading = ref(false);
const importLoading = ref(false);
const refreshBtnAnimating = ref(false);
const selectedRowKeys = ref<string[]>([]);
const batchDeleting = ref(false);
const createModalVisible = ref(false);
const creatingPoc = ref(false);
const createPocContent = ref('');
const createPocCategory = ref('');
const createPocCategoryPath = ref<string[]>([]);
const createCategoryCascaderOpen = ref(false);
const createCategoryEditingNodeValue = ref('');
const createCategoryDraft = ref('');
const categoryRenameEditingValue = ref('');
const categoryRenameDraft = ref('');
const keepCreateCascaderOpenOnce = ref(false);
const creatingCategory = ref(false);
const categoryActionLoading = ref(false);
const categoryOptions = ref<string[]>([]);
const categoryLoading = ref(false);
const hasDashboardTagStats = ref(false);
const router = useRouter();

const severities = ref([
  { label: 'critical', value: 'critical', color: '#ff4d4f', count: 0 },
  { label: 'high', value: 'high', color: '#fa8c16', count: 0 },
  { label: 'medium', value: 'medium', color: '#1890ff', count: 0 },
  { label: 'low', value: 'low', color: '#52c41a', count: 0 },
  { label: 'info', value: 'info', color: '#a0aec0', count: 0 },
  { label: 'unknown', value: 'unknown', color: '#94a3b8', count: 0 },
]);

let tagsPieChart: Chart | null = null;
let refreshBtnTimer: ReturnType<typeof setTimeout> | null = null;
const tagsPieChartRef = ref<HTMLElement | null>(null);
const detailModalVisible = ref(false);
const detailLoading = ref(false);
const detailData = ref<POC | null>(null);
const detailEditing = ref(false);
const detailEditSaving = ref(false);
const detailDeleting = ref(false);
const detailEditSource = ref('');
const detailEditFields = reactive<PocEditableFields>(createEmptyPocEditableFields());

const data = ref<POC[]>([]);
const pagination = ref({ 
  current: 1, 
  pageSize: 20, 
  total: 0,
  showSizeChanger: true,
  showTotal: (total: number) => `共 ${total} 条`
});
const tablePageTransitionKey = computed(() =>
  `${pagination.value.current}-${pagination.value.pageSize}`
);

const columns = computed(() => [
  {
    title: 'ID',
    dataIndex: 'id',
    key: 'id',
    width: 100,
  },
  { title: '状态/等级', dataIndex: ['info', 'severity'], key: 'severity', width: 120 },
  { title: 'POC名称', dataIndex: ['info', 'name'], key: 'name', minWidth: 360 },
  { title: 'Tags', dataIndex: ['info', 'tags'], key: 'tags', width: 220 },
  {
    title: '更新日期',
    dataIndex: 'updated_at',
    key: 'updated_at',
    width: 120,
    sorter: true,
    sortDirections: ['descend', 'ascend'],
    sortOrder: sortField.value === 'updated_at' ? (sortOrder.value || null) : null,
  },
]);
const { tableColumns, handleResizeColumn } = useResizableTableColumns(columns);

const detailCurrentSeverity = computed(() => {
  if (!detailData.value) return '';
  return detailEditing.value
    ? (detailEditFields.severity || detailData.value.info?.severity || 'unknown')
    : (detailData.value.info?.severity || 'unknown');
});

const detailCurrentDescription = computed(() => {
  if (!detailData.value) return '';
  return detailEditing.value
    ? (detailEditFields.description || '')
    : (detailData.value.info?.description || '');
});

const parseReferenceText = (text: string) => {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
};

const detailCurrentReferences = computed(() => {
  if (!detailData.value) return [];
  return detailEditing.value
    ? parseReferenceText(detailEditFields.referenceText || '')
    : (detailData.value.info?.reference || []);
});

const applyDetailEditFields = (next: PocEditableFields) => {
  detailEditFields.templateId = next.templateId;
  detailEditFields.name = next.name;
  detailEditFields.author = next.author;
  detailEditFields.severity = next.severity;
  detailEditFields.description = next.description;
  detailEditFields.referenceText = next.referenceText;
};

const tagDisplayLimit = 3;
const CREATE_POC_TEMPLATE = `id: 

info: 
  name: 
  author: 
  severity: 
  tags: 
  metadata: 
    fofa-query: 

http:
  - raw:
    - |
      GET /XXX HTTP/1.1

matchers:
  - type: dsl
    dsl:
      - "status_code == 200 && contains(body,'')"
`;
const CATEGORY_CREATE_PREFIX = '__create__:';

const getRowKey = (record: POC) => record.id;

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  preserveSelectedRowKeys: true,
  onChange: (keys: (string | number)[]) => {
    selectedRowKeys.value = keys.map((item) => String(item));
  },
}));

const toggleSearchPanel = () => {
  searchExpanded.value = !searchExpanded.value;
};

const clearSelection = () => {
  selectedRowKeys.value = [];
};

const handleBatchDelete = async () => {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选要删除的POC');
    return;
  }
  batchDeleting.value = true;
  try {
    const ids = [...selectedRowKeys.value];
    const results = await Promise.allSettled(ids.map((id) => deletePoc(id)));
    const successCount = results.filter((item) => item.status === 'fulfilled').length;
    const failCount = results.length - successCount;
    if (successCount > 0) {
      message.success(`已删除 ${successCount} 条 POC`);
    }
    if (failCount > 0) {
      message.warning(`${failCount} 条删除失败，请重试`);
    }
    selectedRowKeys.value = [];
    await fetchData();
  } catch (error: any) {
    console.error('Batch delete POCs failed', error);
    message.error(error?.response?.data?.msg || error?.message || '批量删除失败');
  } finally {
    batchDeleting.value = false;
  }
};

const openCreateModal = () => {
  createPocCategory.value = '';
  createPocCategoryPath.value = [];
  createCategoryCascaderOpen.value = false;
  createCategoryEditingNodeValue.value = '';
  createCategoryDraft.value = '';
  clearRenameCategoryEditing();
  keepCreateCascaderOpenOnce.value = false;
  createPocContent.value = CREATE_POC_TEMPLATE;
  createModalVisible.value = true;
  void fetchCategoryOptions();
};

const handleCreatePoc = async () => {
  const content = createPocContent.value.trim();
  if (!content) {
    message.warning('请输入 POC 源码');
    return;
  }

  creatingPoc.value = true;
  try {
    await createPoc(content, createPocCategory.value);
    message.success('POC 提交成功');
    createModalVisible.value = false;
    pagination.value.current = 1;
    await fetchData();
  } catch (error: any) {
    console.error('Create POC failed', error);
    message.error(error?.response?.data?.msg || error?.message || '提交失败');
  } finally {
    creatingPoc.value = false;
  }
};

const normalizeCategoryList = (res: any): string[] => {
  const payload = res?.data ?? res ?? {};
  const items = Array.isArray(payload?.items) ? payload.items : [];
  return items
    .map((item: unknown) => String(item ?? '').trim())
    .filter((item: string) => item.length > 0);
};

const applyCategoryOptions = (items: string[]) => {
  const merged = [
    createPocCategory.value.trim(),
    categoryFilter.value.trim(),
    ...items,
  ].filter((item) => item.length > 0);
  categoryOptions.value = Array.from(new Set(merged));
};

const normalizeCategoryPath = (value: string) => {
  return value
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0)
    .join('/');
};

const buildCategoryValuePath = (path: string) => {
  const normalized = normalizeCategoryPath(path);
  if (!normalized) return [];
  const segments = normalized.split('/');
  const values: string[] = [];
  let current = '';
  segments.forEach((segment) => {
    current = current ? `${current}/${segment}` : segment;
    values.push(current);
  });
  return values;
};

const getCategoryLeafName = (path: string) => {
  const normalized = normalizeCategoryPath(path);
  if (!normalized) return '';
  const segments = normalized.split('/');
  return segments[segments.length - 1] || '';
};

const getCategoryParentPath = (path: string) => {
  const normalized = normalizeCategoryPath(path);
  if (!normalized) return '';
  const segments = normalized.split('/');
  segments.pop();
  return segments.join('/');
};

const pathHasPrefix = (targetPath: string, basePath: string) => {
  const target = normalizeCategoryPath(targetPath);
  const base = normalizeCategoryPath(basePath);
  if (!target || !base) return false;
  return target === base || target.startsWith(`${base}/`);
};

const replacePathPrefix = (targetPath: string, oldPath: string, newPath: string) => {
  const target = normalizeCategoryPath(targetPath);
  const oldValue = normalizeCategoryPath(oldPath);
  const nextValue = normalizeCategoryPath(newPath);
  if (!target || !oldValue || !nextValue) return target;
  if (target === oldValue) return nextValue;
  if (target.startsWith(`${oldValue}/`)) {
    return `${nextValue}${target.slice(oldValue.length)}`;
  }
  return target;
};

const stopCategoryActionEvent = (event: MouseEvent | KeyboardEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

const focusRenameCategoryInlineInput = () => {
  nextTick(() => {
    const editor = document.querySelector<HTMLElement>('.category-rename-editor');
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  });
};

const syncRenameCategoryEditorText = (value: string) => {
  nextTick(() => {
    const editor = document.querySelector<HTMLElement>('.category-rename-editor');
    if (editor && editor.textContent !== value) {
      editor.textContent = value;
    }
  });
};

const clearRenameCategoryEditing = () => {
  categoryRenameEditingValue.value = '';
  categoryRenameDraft.value = '';
};

const applySelectionAfterCategoryRename = (oldPath: string, newPath: string) => {
  const nextCreatePath = replacePathPrefix(createPocCategory.value, oldPath, newPath);
  if (nextCreatePath !== createPocCategory.value) {
    createPocCategory.value = nextCreatePath;
    createPocCategoryPath.value = buildCategoryValuePath(nextCreatePath);
  }

  const nextFilterPath = replacePathPrefix(categoryFilter.value, oldPath, newPath);
  if (nextFilterPath !== categoryFilter.value) {
    categoryFilter.value = nextFilterPath;
    categoryFilterPath.value = buildCategoryValuePath(nextFilterPath);
    ensureCategoryTreeExpandedByPath(nextFilterPath);
  }
};

const applySelectionAfterCategoryDelete = (path: string) => {
  if (pathHasPrefix(createPocCategory.value, path)) {
    createPocCategory.value = '';
    createPocCategoryPath.value = [];
  }
  if (pathHasPrefix(categoryFilter.value, path)) {
    categoryFilter.value = '';
    categoryFilterPath.value = [];
  }
};

const startRenameCategory = (path: string) => {
  if (categoryActionLoading.value) return;
  clearCreateCategoryEditing();
  categoryRenameEditingValue.value = normalizeCategoryPath(path);
  categoryRenameDraft.value = getCategoryLeafName(path);
  syncRenameCategoryEditorText(categoryRenameDraft.value);
  focusRenameCategoryInlineInput();
};

const handleRenameCategorySubmit = async (rawName?: string) => {
  const oldPath = normalizeCategoryPath(categoryRenameEditingValue.value);
  if (!oldPath) return;
  if (categoryActionLoading.value) return;

  const categoryName = (rawName ?? categoryRenameDraft.value).trim();
  if (!categoryName) {
    message.warning('分类名称不能为空');
    focusRenameCategoryInlineInput();
    return;
  }
  if (categoryName.includes('/')) {
    message.warning('请输入分类名称，不要包含 /');
    focusRenameCategoryInlineInput();
    return;
  }

  const parentPath = getCategoryParentPath(oldPath);
  const newPath = normalizeCategoryPath(parentPath ? `${parentPath}/${categoryName}` : categoryName);
  if (!newPath) {
    message.warning('分类名称不能为空');
    focusRenameCategoryInlineInput();
    return;
  }
  if (newPath === oldPath) {
    clearRenameCategoryEditing();
    return;
  }

  categoryActionLoading.value = true;
  try {
    const res: any = await updatePocCategoryApi(oldPath, newPath);
    message.success(res?.msg || '分类重命名成功');
    applySelectionAfterCategoryRename(oldPath, newPath);
    await fetchCategoryOptions();
    await fetchData();
    clearRenameCategoryEditing();
  } catch (error: any) {
    console.error('Update POC category failed', error);
    message.error(error?.response?.data?.msg || error?.message || '分类重命名失败');
    focusRenameCategoryInlineInput();
  } finally {
    categoryActionLoading.value = false;
  }
};

const handleDeleteCategory = async (path: string) => {
  const normalizedPath = normalizeCategoryPath(path);
  if (!normalizedPath) return;
  if (categoryActionLoading.value) return;

  categoryActionLoading.value = true;
  try {
    const res: any = await deletePocCategoryApi(normalizedPath);
    message.success(res?.msg || '分类删除成功');
    applySelectionAfterCategoryDelete(normalizedPath);
    await fetchCategoryOptions();
    await fetchData();
    clearRenameCategoryEditing();
    clearCreateCategoryEditing();
  } catch (error: any) {
    console.error('Delete POC category failed', error);
    message.error(error?.response?.data?.msg || error?.message || '分类删除失败');
  } finally {
    categoryActionLoading.value = false;
  }
};

const renderCategoryOptionLabel = (path: string, label: string) => {
  const normalizedPath = normalizeCategoryPath(path);
  if (categoryRenameEditingValue.value === normalizedPath) {
    return h('span', {
      class: 'category-rename-editor',
      contenteditable: String(!categoryActionLoading.value),
      spellcheck: 'false',
      tabindex: 0,
      onVnodeMounted: () => {
        syncRenameCategoryEditorText(categoryRenameDraft.value);
      },
      onInput: (event: Event) => {
        categoryRenameDraft.value = (event.target as HTMLElement).textContent || '';
      },
      onMousedown: (event: MouseEvent) => {
        stopCategoryActionEvent(event);
      },
      onClick: (event: MouseEvent) => {
        stopCategoryActionEvent(event);
      },
      onKeydown: (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          const text = (event.currentTarget as HTMLElement).textContent || '';
          void handleRenameCategorySubmit(text);
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          clearRenameCategoryEditing();
        }
      },
    });
  }

  return h('span', { class: 'category-node-wrap' }, [
    h('span', { class: 'category-node-text' }, label),
    h('span', { class: 'category-node-actions' }, [
      h(EditOutlined, {
        class: 'category-action-icon',
        onMousedown: (event: MouseEvent) => {
          stopCategoryActionEvent(event);
        },
        onClick: (event: MouseEvent) => {
          stopCategoryActionEvent(event);
          startRenameCategory(normalizedPath);
        },
      }),
      h(
        Popconfirm,
        {
          title: `确认删除分类「${normalizedPath}」？`,
          okText: '确认',
          cancelText: '取消',
          onConfirm: () => {
            void handleDeleteCategory(normalizedPath);
          },
        },
        {
          default: () => h(DeleteOutlined, {
            class: 'category-action-icon category-action-icon--danger',
            onMousedown: (event: MouseEvent) => {
              stopCategoryActionEvent(event);
            },
            onClick: (event: MouseEvent) => {
              stopCategoryActionEvent(event);
            },
          }),
        }
      ),
    ]),
  ]);
};

interface CategoryCascaderOption {
  label: any;
  value: string;
  children?: CategoryCascaderOption[];
  isLeaf?: boolean;
  sortLabel?: string;
}

interface CategoryTreeData {
  title: any;
  key: string;
  children?: CategoryTreeData[];
  sortLabel?: string;
}

const buildCategoryCascaderOptions = (categories: string[]): CategoryCascaderOption[] => {
  const root: CategoryCascaderOption[] = [];
  const nodeMap = new Map<string, CategoryCascaderOption>();
  const normalized = categories
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  normalized.forEach((categoryPath) => {
    const segments = categoryPath
      .split('/')
      .map((segment) => segment.trim())
      .filter((segment) => segment.length > 0);
    if (!segments.length) return;

    let currentPath = '';
    let parentPath = '';
    segments.forEach((segment) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      let node = nodeMap.get(currentPath);
      if (!node) {
        node = {
          label: renderCategoryOptionLabel(currentPath, segment),
          value: currentPath,
          children: [],
          sortLabel: segment,
        };
        nodeMap.set(currentPath, node);
        if (!parentPath) {
          root.push(node);
        } else {
          const parent = nodeMap.get(parentPath);
          if (parent) {
            parent.children = parent.children || [];
            parent.children.push(node);
          }
        }
      }
      parentPath = currentPath;
    });
  });

  const finalize = (nodes: CategoryCascaderOption[]) => {
    nodes.sort((a, b) => {
      const left = a.sortLabel || getCategoryLeafName(a.value);
      const right = b.sortLabel || getCategoryLeafName(b.value);
      return left.localeCompare(right, 'zh-Hans-CN');
    });
    nodes.forEach((node) => {
      if (node.children?.length) {
        finalize(node.children);
      } else {
        delete node.children;
      }
    });
  };

  finalize(root);
  return root;
};

const buildCategoryTreeData = (categories: string[]): CategoryTreeData[] => {
  const root: CategoryTreeData[] = [];
  const nodeMap = new Map<string, CategoryTreeData>();
  const normalized = categories
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  normalized.forEach((categoryPath) => {
    const segments = categoryPath
      .split('/')
      .map((segment) => segment.trim())
      .filter((segment) => segment.length > 0);
    if (!segments.length) return;

    let currentPath = '';
    let parentPath = '';
    segments.forEach((segment) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      let node = nodeMap.get(currentPath);
      if (!node) {
        node = {
          title: renderCategoryOptionLabel(currentPath, segment),
          key: currentPath,
          children: [],
          sortLabel: segment,
        };
        nodeMap.set(currentPath, node);
        if (!parentPath) {
          root.push(node);
        } else {
          const parent = nodeMap.get(parentPath);
          if (parent) {
            parent.children = parent.children || [];
            parent.children.push(node);
          }
        }
      }
      parentPath = currentPath;
    });
  });

  const finalize = (nodes: CategoryTreeData[]) => {
    nodes.sort((a, b) => {
      const left = a.sortLabel || getCategoryLeafName(a.key);
      const right = b.sortLabel || getCategoryLeafName(b.key);
      return left.localeCompare(right, 'zh-Hans-CN');
    });
    nodes.forEach((node) => {
      if (node.children?.length) {
        finalize(node.children);
      } else {
        delete node.children;
      }
    });
  };

  finalize(root);
  return root;
};

const categoryFilterTreeData = computed(() => buildCategoryTreeData(categoryOptions.value));

const categoryTreeSelectedKeys = computed(() => (
  categoryFilter.value ? [categoryFilter.value] : []
));

const ensureCategoryTreeExpandedByPath = (path: string) => {
  const normalized = normalizeCategoryPath(path);
  if (!normalized) return;
  const parentKeys = buildCategoryValuePath(normalized).slice(0, -1);
  if (!parentKeys.length) return;
  const merged = new Set([...categoryTreeExpandedKeys.value, ...parentKeys]);
  categoryTreeExpandedKeys.value = Array.from(merged);
};

const categoryCascaderOptions = computed(() => buildCategoryCascaderOptions(categoryOptions.value));
const getCreateNodeValue = (parentPath: string) => `${CATEGORY_CREATE_PREFIX}${parentPath}`;

const isCreateNodeValue = (value: string) => value.startsWith(CATEGORY_CREATE_PREFIX);

const getCreateNodeParentPath = (value: string) => normalizeCategoryPath(value.slice(CATEGORY_CREATE_PREFIX.length));

const focusCreateCategoryInlineInput = () => {
  nextTick(() => {
    const editor = document.querySelector<HTMLElement>(
      '.create-category-cascader-popup .create-category-inline-editor'
    );
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  });
};

const syncInlineEditorText = (value: string) => {
  nextTick(() => {
    const editor = document.querySelector<HTMLElement>(
      '.create-category-cascader-popup .create-category-inline-editor'
    );
    if (editor && editor.textContent !== value) {
      editor.textContent = value;
    }
  });
};

const clearCreateCategoryEditing = () => {
  createCategoryEditingNodeValue.value = '';
  createCategoryDraft.value = '';
  keepCreateCascaderOpenOnce.value = false;
};

const handleCreateCategorySubmit = async (rawName?: string) => {
  const editNodeValue = createCategoryEditingNodeValue.value;
  if (!isCreateNodeValue(editNodeValue)) return;

  const categoryName = (rawName ?? createCategoryDraft.value).trim();
  if (!categoryName) {
    message.warning('分类名称不能为空');
    focusCreateCategoryInlineInput();
    return;
  }
  if (categoryName.includes('/')) {
    message.warning('请输入分类名称，不要包含 /');
    focusCreateCategoryInlineInput();
    return;
  }

  const parentPath = getCreateNodeParentPath(editNodeValue);
  const targetPath = normalizeCategoryPath(parentPath ? `${parentPath}/${categoryName}` : categoryName);
  const ok = await createCategoryWithPath(targetPath);
  if (ok) {
    clearCreateCategoryEditing();
    return;
  }
  focusCreateCategoryInlineInput();
};

const renderCreateNodeLabel = (parentPath: string) => {
  const nodeValue = getCreateNodeValue(parentPath);
  if (createCategoryEditingNodeValue.value !== nodeValue) {
    return h('span', { class: 'create-category-node-label' }, '+ 新增分类');
  }

  return h('span', {
    class: 'create-category-inline-editor',
    contenteditable: String(!creatingCategory.value),
    spellcheck: 'false',
    tabindex: 0,
    onVnodeMounted: () => {
      syncInlineEditorText('');
    },
    onInput: (event: Event) => {
      createCategoryDraft.value = (event.target as HTMLElement).textContent || '';
    },
    onMousedown: (event: MouseEvent) => {
      event.stopPropagation();
    },
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
    },
    onKeydown: (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === 'Enter') {
        event.preventDefault();
        const text = (event.currentTarget as HTMLElement).textContent || '';
        void handleCreateCategorySubmit(text);
      }
    },
  });
};

const buildCreateNode = (parentPath: string): CategoryCascaderOption => ({
  label: renderCreateNodeLabel(parentPath),
  value: getCreateNodeValue(parentPath),
  isLeaf: true,
});

const attachCreateNode = (nodes: CategoryCascaderOption[]): CategoryCascaderOption[] => {
  return nodes.map((node) => {
    const childNodes = node.children?.length ? attachCreateNode(node.children) : [];
    return {
      label: node.label,
      value: node.value,
      children: [...childNodes, buildCreateNode(node.value)],
    };
  });
};

const categoryCreateCascaderOptions = computed(() => {
  const options = attachCreateNode(categoryCascaderOptions.value);
  return [...options, buildCreateNode('')];
});

const fetchCategoryOptions = async (keyword = '') => {
  categoryLoading.value = true;
  try {
    const res: any = await listPocCategories(keyword);
    applyCategoryOptions(normalizeCategoryList(res));
  } catch (error) {
    console.error('Failed to fetch POC categories', error);
  } finally {
    categoryLoading.value = false;
  }
};

const clearCategoryFilter = () => {
  categoryFilter.value = '';
  categoryFilterPath.value = [];
  clearRenameCategoryEditing();
  pagination.value.current = 1;
  fetchData();
};

const handleCategoryTreeSelect = (selectedKeys: (string | number)[]) => {
  const path = selectedKeys.length ? normalizeCategoryPath(String(selectedKeys[0])) : '';
  categoryFilter.value = path;
  categoryFilterPath.value = path ? buildCategoryValuePath(path) : [];
  ensureCategoryTreeExpandedByPath(path);
  clearRenameCategoryEditing();
  pagination.value.current = 1;
  fetchData();
};

const handleCategoryTreeExpand = (expandedKeys: (string | number)[]) => {
  categoryTreeExpandedKeys.value = expandedKeys.map((key) => String(key));
  categoryTreeAutoExpandParent.value = false;
};

const handleCreateCategoryChange = (value: string[]) => {
  const path = Array.isArray(value) ? value : [];
  if (!path.length) {
    createPocCategoryPath.value = [];
    createPocCategory.value = '';
    clearCreateCategoryEditing();
    clearRenameCategoryEditing();
    return;
  }

  const lastValue = String(path[path.length - 1] || '');
  if (!isCreateNodeValue(lastValue)) {
    createPocCategoryPath.value = path;
    createPocCategory.value = normalizeCategoryPath(lastValue);
    clearCreateCategoryEditing();
    clearRenameCategoryEditing();
    return;
  }

  const parentPath = getCreateNodeParentPath(lastValue);
  clearRenameCategoryEditing();
  createPocCategoryPath.value = parentPath ? buildCategoryValuePath(parentPath) : [];
  createPocCategory.value = parentPath;
  createCategoryEditingNodeValue.value = lastValue;
  createCategoryDraft.value = '';
  syncInlineEditorText('');
  keepCreateCascaderOpenOnce.value = true;
  createCategoryCascaderOpen.value = true;
  focusCreateCategoryInlineInput();
};

const handleCreateCategoryDropdownVisibleChange = (open: boolean) => {
  if (!open && keepCreateCascaderOpenOnce.value) {
    keepCreateCascaderOpenOnce.value = false;
    createCategoryCascaderOpen.value = true;
    focusCreateCategoryInlineInput();
    return;
  }
  createCategoryCascaderOpen.value = open;
  if (!open) {
    clearCreateCategoryEditing();
    clearRenameCategoryEditing();
  }
};

const selectCreatedCategory = (path: string) => {
  createPocCategory.value = path;
  createPocCategoryPath.value = buildCategoryValuePath(path);
};

const createCategoryWithPath = async (rawPath: string) => {
  const path = normalizeCategoryPath(rawPath);
  if (!path) {
    return false;
  }
  if (creatingCategory.value) {
    return false;
  }

  const exists = categoryOptions.value.some((item) => normalizeCategoryPath(item) === path);
  if (exists) {
    selectCreatedCategory(path);
    return true;
  }

  creatingCategory.value = true;
  try {
    const res: any = await createPocCategoryApi(path);
    const finalPath = normalizeCategoryPath(res?.data?.item?.path || path);
    message.success(res?.msg || '分类创建成功');
    await fetchCategoryOptions();
    selectCreatedCategory(finalPath);
    return true;
  } catch (error: any) {
    console.error('Create POC category failed', error);
    message.error(error?.response?.data?.msg || error?.message || '分类创建失败');
    return false;
  } finally {
    creatingCategory.value = false;
  }
};

const buildPocQueryParams = (withPagination = true) => {
  const params: any = {};
  if (withPagination) {
    params.page = pagination.value.current;
    params.page_size = pagination.value.pageSize;
  }
  if (keyword.value.trim()) params.keyword = keyword.value.trim();
  if (content.value.trim()) params.content = content.value.trim();
  if (sourceFilter.value && sourceFilter.value.trim()) {
    params.source = sourceFilter.value.trim();
  }
  if (categoryFilter.value && categoryFilter.value.trim()) {
    params.category = categoryFilter.value.trim();
  }
  if (selectedSeverity.value.length) params.severity = selectedSeverity.value.join(',');
  if (selectedTags.value.length) params.tags = selectedTags.value.join(',');
  if (dateRange.value?.length === 2) {
    const [start, end] = dateRange.value;
    params.start_date = start?.format ? start.format('YYYY-MM-DD') : start;
    params.end_date = end?.format ? end.format('YYYY-MM-DD') : end;
  }
  if (sortField.value) params.sort_field = sortField.value;
  if (sortOrder.value) params.sort_order = sortOrder.value;
  return params;
};

const decodeFilename = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const getExportFilename = (headers: Record<string, any> | undefined) => {
  const fallback = `pocs-export-${new Date().toISOString().slice(0, 10)}.zip`;
  const disposition = headers?.['content-disposition'] || headers?.['Content-Disposition'];
  if (!disposition || typeof disposition !== 'string') return fallback;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) return decodeFilename(utf8Match[1].replace(/"/g, ''));
  const normalMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (normalMatch?.[1]) return decodeFilename(normalMatch[1]);
  return fallback;
};

const handleExport = async () => {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选要导出的POC');
    return;
  }

  exportLoading.value = true;
  try {
    const response = await exportPocs(selectedRowKeys.value);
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
    console.error('Export POCs failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导出失败');
  } finally {
    exportLoading.value = false;
  }
};

const handleImportPocs = async (options: any) => {
  const file = options?.file as File | undefined;
  if (!file) {
    message.error('未获取到导入文件');
    options?.onError?.(new Error('file is required'));
    return;
  }

  const filename = file.name.toLowerCase();
  if (!filename.endsWith('.zip')) {
    message.warning('POC 导入仅支持 .zip 文件');
    options?.onError?.(new Error('invalid file type'));
    return;
  }

  const formData = new FormData();
  formData.append('file', file);

  importLoading.value = true;
  try {
    const res: any = await importPocs(formData);
    message.success(res?.msg || '导入成功');
    options?.onSuccess?.(res);
    pagination.value.current = 1;
    await fetchData();
    await loadDashboardStats();
  } catch (error: any) {
    console.error('Import POCs failed', error);
    message.error(error?.response?.data?.msg || error?.message || '导入失败');
    options?.onError?.(error);
  } finally {
    importLoading.value = false;
  }
};

const tagStatsView = computed(() => {
  const baseItems = tagStats.value.length
    ? tagStats.value
    : topTags.value.map((tag) => ({ tag, count: 0 }));
  const map = new Map<string, number>();
  baseItems.forEach((item) => {
    if (!item?.tag) return;
    const key = item.tag.trim();
    if (!key) return;
    const nextCount = typeof item.count === 'number' ? item.count : 0;
    map.set(key, Math.max(map.get(key) || 0, nextCount));
  });
  return Array.from(map, ([tag, count]) => ({ tag, count }));
});

const severityStatsView = computed(() => {
  return severities.value.map((item) => ({
    ...item,
    count: typeof item.count === 'number' ? item.count : 0,
  }));
});

const isTagsChartEmpty = computed(() => {
  return !tagStatsView.value.some((item) => Number(item.count) > 0);
});

const loadDashboardStats = async () => {
  try {
    const res = await getDashboardStats();
    const payload = res.data || {};
    applySeverityStats(payload.poc_severity_stats || []);
    applyTagStats(payload.poc_tag_stats || []);
  } catch (error) {
    console.error('Failed to load dashboard stats', error);
  }
};

const fetchData = async () => {
  loading.value = true;
  try {
    const params = buildPocQueryParams(true);
    const res = await listPocs({
      ...params,
    });
    data.value = res.data.items;
    pagination.value.total = res.data.total;
    updateTopTags(res.data);
    updateSourceOptions(res.data);
  } catch (error) {
    console.error('Failed to fetch POCs', error);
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

const handleReset = () => {
  keyword.value = '';
  content.value = '';
  sourceFilter.value = '';
  categoryFilter.value = '';
  categoryFilterPath.value = [];
  clearRenameCategoryEditing();
  selectedSeverity.value = [];
  selectedTags.value = [];
  dateRange.value = [];
  sortField.value = '';
  sortOrder.value = '';
  pagination.value.current = 1;
  fetchData();
};

const handleToolbarRefresh = () => {
  refreshBtnAnimating.value = true;
  if (refreshBtnTimer) {
    clearTimeout(refreshBtnTimer);
    refreshBtnTimer = null;
  }
  refreshBtnTimer = setTimeout(() => {
    refreshBtnAnimating.value = false;
    refreshBtnTimer = null;
  }, 720);
  handleReset();
};

const getSeverityText = (sev: string) => {
  return sev || '-';
};

const getSeverityTagColor = (sev?: string) => {
  const map: any = {
    critical: 'red',
    high: 'orange',
    medium: 'blue',
    low: 'green',
    info: 'default',
    unknown: 'default',
  };
  return map[sev || ''] || 'default';
};

const formatId = (id?: string) => {
  if (!id) return '-';
  return id.length > 8 ? `${id.slice(0, 8)}...` : id;
};

const getVisibleTags = (tags?: string[]) => (tags || []).slice(0, tagDisplayLimit);

const getHiddenTagCount = (tags?: string[]) => Math.max(0, (tags?.length || 0) - tagDisplayLimit);

const getTagTooltip = (tags?: string[]) => (tags || []).join(', ');

const handleSeverityToggle = (value: string) => {
  if (selectedSeverity.value.includes(value)) {
    selectedSeverity.value = selectedSeverity.value.filter((item) => item !== value);
  } else {
    selectedSeverity.value = [...selectedSeverity.value, value];
  }
  handleSearch();
};

const loadDetailById = async (id: string) => {
  const res: any = await getPocDetail(id);
  if (res?.code === 200) {
    detailData.value = res.data;
    return;
  }
  if (res?.id) {
    detailData.value = res as POC;
    return;
  }
  throw new Error(res?.msg || '获取详情失败');
};

const handleDetail = async (record: POC) => {
  if (!record?.id) {
    message.error('无效的POC ID');
    return;
  }
  detailEditing.value = false;
  detailModalVisible.value = true;
  detailLoading.value = true;
  detailData.value = null;
  try {
    await loadDetailById(record.id);
  } catch (error) {
    console.error('Failed to fetch POC detail', error);
    message.error((error as Error)?.message || '网络错误，无法获取详情');
  } finally {
    detailLoading.value = false;
  }
};

const openDetailEdit = () => {
  if (!detailData.value) {
    message.warning('暂无可编辑POC');
    return;
  }
  applyDetailEditFields(createEditableFieldsFromPoc(detailData.value));
  detailEditSource.value = detailData.value.raw_content || '';
  detailEditing.value = true;
};

const cancelDetailEdit = () => {
  detailEditing.value = false;
};

const handleDeleteDetailPoc = async () => {
  if (!detailData.value?.id) return;
  detailDeleting.value = true;
  try {
    await deletePoc(detailData.value.id);
    message.success('POC 删除成功');
    detailModalVisible.value = false;
    detailData.value = null;
    detailEditing.value = false;
    await fetchData();
  } catch (error: any) {
    console.error('Failed to delete POC detail', error);
    message.error(error?.response?.data?.msg || error?.message || '删除失败');
  } finally {
    detailDeleting.value = false;
  }
};

const handleDetailEditSave = async () => {
  if (!detailData.value?.id) return;
  if (!detailEditSource.value.trim()) {
    message.warning('POC 源码不能为空');
    return;
  }

  if (!extractEditableFieldsFromSource(detailEditSource.value)) {
    message.error('源码 YAML 格式错误，请修复后重试');
    return;
  }

  const finalSource = detailEditSource.value.trim();
  detailEditSaving.value = true;
  try {
    await updatePoc(detailData.value.id, finalSource);
    message.success('POC 更新成功');
    detailEditing.value = false;
    detailLoading.value = true;
    await loadDetailById(detailData.value.id);
    await fetchData();
  } catch (error) {
    console.error('Failed to update POC detail', error);
    message.error((error as any)?.response?.data?.msg || (error as Error)?.message || '保存失败');
  } finally {
    detailEditSaving.value = false;
    detailLoading.value = false;
  }
};

watch(
  detailEditSource,
  (value) => {
    if (!detailEditing.value) return;
    const next = extractEditableFieldsFromSource(value);
    if (!next) return;
    applyDetailEditFields(next);
  }
);

watch(
  categoryFilterTreeData,
  () => {
    if (categoryFilter.value) {
      ensureCategoryTreeExpandedByPath(categoryFilter.value);
    }
  },
  { immediate: true }
);

const handleCloseDetailModal = () => {
  detailEditing.value = false;
  detailEditSaving.value = false;
  detailDeleting.value = false;
  detailEditSource.value = '';
};

const handleOpenInNewTab = () => {
  if (!detailData.value?.id) {
    message.warning('暂无可打开的POC详情');
    return;
  }
  const routeUrl = router.resolve({ name: 'POCDetail', params: { id: detailData.value.id } });
  window.open(routeUrl.href, '_blank');
};

const normalizeTagList = (tags: any) => {
  if (!tags) return [];
  if (Array.isArray(tags)) {
    return tags
      .filter((tag) => typeof tag === 'string')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }
  if (typeof tags === 'object') {
    return Object.entries(tags)
      .filter(([, count]) => typeof count === 'number')
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .map(([tag]) => tag);
  }
  return [];
};

const buildTopTagStatsFromItems = (items: POC[], limit = 10): PocTagStat[] => {
  const counts: Record<string, number> = {};
  items.forEach((item) => {
    const tags = item.info?.tags || [];
    tags.forEach((tag) => {
      if (!tag) return;
      const key = tag.trim();
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
};

const updateTopTags = (payload: any) => {
  const listStats = normalizeTagStats(payload?.top_tags ?? payload?.tags ?? payload?.tag_stats);
  const derivedStats = buildTopTagStatsFromItems(payload?.items || []);
  const fallbackStats = listStats.length ? listStats : derivedStats;

  if (!hasDashboardTagStats.value) {
    tagStats.value = fallbackStats;
    nextTick(() => {
      requestAnimationFrame(() => {
        renderTagsPieChart(tagStats.value);
      });
    });
  }

  const activeStats = hasDashboardTagStats.value ? tagStats.value : fallbackStats;
  const tagSource = activeStats.map((item) => item.tag);
  topTags.value = Array.from(new Set([...tagSource, ...selectedTags.value]));
};

const normalizeTagStats = (stats: unknown): PocTagStat[] => {
  if (Array.isArray(stats)) {
    return stats
      .map((item: any) => {
        if (typeof item === 'string') {
          return { tag: item.trim(), count: 1 };
        }
        return {
          tag: String(item?.tag ?? '').trim(),
          count: Number(item?.count ?? 0),
        };
      })
      .filter((item) => item.tag && item.count > 0);
  }
  if (stats && typeof stats === 'object') {
    return Object.entries(stats as Record<string, unknown>)
      .map(([tag, count]) => ({
        tag: tag.trim(),
        count: Number(count ?? 0),
      }))
      .filter((item) => item.tag && item.count > 0);
  }
  return [];
};

const applyTagStats = (stats: unknown) => {
  const normalized = normalizeTagStats(stats)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  if (!normalized.length) {
    hasDashboardTagStats.value = false;
    tagStats.value = [];
    renderTagsPieChart([]);
    return;
  }
  hasDashboardTagStats.value = true;
  const limitedStats = normalized;
  tagStats.value = limitedStats;
  const tags = limitedStats
    .map((item) => item.tag)
    .filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => tag.trim());
  topTags.value = Array.from(new Set([...tags, ...selectedTags.value]));
  nextTick(() => {
    requestAnimationFrame(() => {
      renderTagsPieChart(tagStats.value);
    });
  });
};

const applySeverityStats = (stats: PocSeverityStat[]) => {
  if (!stats.length) return;
  const map = new Map(stats.map((item) => [item.severity, item.count]));
  severities.value = severities.value.map((item) => ({
    ...item,
    count: map.get(item.value) ?? 0,
  }));
};

const renderTagsPieChart = (stats: PocTagStat[]) => {
  if (tagsPieChart) {
    tagsPieChart.destroy();
    tagsPieChart = null;
  }
  const validStats = stats.filter((item) => item?.tag && Number(item.count) > 0);
  if (!validStats.length) return;
  const container = tagsPieChartRef.value;
  if (!container) return;
  const data = validStats.map((item) => ({ tag: item.tag, count: item.count }));
  tagsPieChart = new Chart({
    container,
    autoFit: true,
    height: 180,
    padding: 8,
  });
  tagsPieChart.coordinate({ type: 'theta', innerRadius: 0.6, outerRadius: 0.88 });
  tagsPieChart
    .interval()
    .data(data)
    .encode('y', 'count')
    .encode('color', 'tag')
    .label({
      text: 'count',
      position: 'inside',
      fontSize: 10,
      fill: '#fff',
    })
    .legend(false)
    .tooltip({ showMarkers: false });
  tagsPieChart.render();
};

const buildSourceOptionsFromItems = (items: any[]) => {
  const sources = items
    .map((item) => item?.source || item?.info?.source)
    .filter((source) => typeof source === 'string')
    .map((source) => source.trim())
    .filter((source) => source.length > 0);
  return Array.from(new Set(sources));
};

const updateSourceOptions = (payload: any) => {
  const apiSources = normalizeTagList(
    payload?.sources ?? payload?.source_options ?? payload?.source_list
  );
  const derivedSources = apiSources.length ? apiSources : buildSourceOptionsFromItems(payload?.items || []);
  if (!derivedSources.length && sourceOptions.value.length) return;
  const merged = new Set(
    [...derivedSources, sourceFilter.value].filter(
      (item) => typeof item === 'string' && item.trim().length > 0
    )
  );
  sourceOptions.value = Array.from(merged);
};

const handleTagToggle = (tag: string) => {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter((item) => item !== tag);
  } else {
    selectedTags.value = [...selectedTags.value, tag];
  }
  handleSearch();
};

const handleTableTagFilter = (tag: string) => {
  const normalizedTag = String(tag || '').trim();
  if (!normalizedTag) return;
  if (!selectedTags.value.includes(normalizedTag)) {
    selectedTags.value = [...selectedTags.value, normalizedTag];
  }
  searchExpanded.value = true;
  pagination.value.current = 1;
  fetchData();
};

onMounted(() => {
  const init = async () => {
    await loadDashboardStats();
    await fetchCategoryOptions();
    await fetchData();
  };
  init();
});

onBeforeUnmount(() => {
  if (refreshBtnTimer) {
    clearTimeout(refreshBtnTimer);
    refreshBtnTimer = null;
  }
  if (tagsPieChart) {
    tagsPieChart.destroy();
    tagsPieChart = null;
  }
});
</script>

<style lang="scss" scoped>
.poc-layout {
  display: flex;
  gap: 20px;
  height: 100%;
  align-items: flex-start;

  .filter-sidebar {
    width: 280px;
    flex-shrink: 0;

    .sidebar-card {
      :deep(.card-body) { padding: 16px; }
      
      .sidebar-section {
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
        
        .tag-rank {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .tag-rank-item {
          width: 100%;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 2px 10px;
          border-radius: $card-radius;
          background: #fff;
          text-align: left;
        }

        .tag-count {
          font-size: 12px;
          color: $text-color-secondary;
          flex-shrink: 0;
          min-width: 24px;
          text-align: right;
        }

        .severity-label {
          font-size: 13px;
          font-weight: 600;
          line-height: 1.2;
          display: block;
          word-break: break-word;
          overflow-wrap: anywhere;
        }

        .tag-checkbox {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1;
          min-width: 0;

          :deep(.ant-tag) {
            margin-inline-end: 0;
            margin-bottom: 0;
          }
        }

        .sidebar-tag {
          margin-inline-end: 0;
        }

        .category-tree-panel {
          border: 1px solid rgba($primary-color, 0.34);
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.78) 100%);
          border-radius: $card-radius;
          padding: 10px 10px 8px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);

          .category-tree-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 10px;

            .category-tree-current {
              font-size: 12px;
              color: $text-color-secondary;
              background: transparent;
              border: 1px solid rgba($primary-color, 0.18);
              border-radius: $card-radius-sm;
              padding: 2px 8px;
              min-width: 0;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }

            :deep(.ant-btn-link) {
              padding-inline: 0;
              height: auto;
              color: $primary-color;
              font-weight: 500;
            }
          }

          .category-filter-tree {
            max-height: 240px;
            overflow: auto;
            padding-right: 2px;

            :deep(.ant-tree) {
              background: transparent;
            }

            :deep(.ant-tree-treenode) {
              padding-block: 2px;
            }

            :deep(.ant-tree-switcher) {
              color: rgba($primary-color, 0.72);
            }

            :deep(.ant-tree-node-content-wrapper) {
              min-height: 28px;
              line-height: 26px;
              border-radius: $card-radius-sm;
              border: 1px solid transparent;
              padding-inline: 6px;
              transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
            }

            :deep(.ant-tree-node-content-wrapper:hover) {
              background: transparent;
              border-color: rgba($primary-color, 0.2);
            }

            :deep(.ant-tree-node-content-wrapper.ant-tree-node-selected) {
              background: transparent;
              border-color: rgba($primary-color, 0.4);
              color: $primary-600;
              box-shadow: inset 0 0 0 1px rgba($primary-color, 0.12);
            }
          }
        }


        .mini-chart-wrapper {
          margin-top: 8px;
          width: 100%;
          min-height: 180px;
          position: relative;
        }

        .mini-chart-container {
          height: 180px;
          width: 100%;
        }

        .mini-chart-empty {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          color: $text-color-secondary;
          pointer-events: none;
        }
      }
    }
  }

  .main-content-panel {
    flex: 1;
    min-width: 0; // Allow flex child shrink
    
    .table-container-card {
      height: 100%;
      
      .table-header-toolbar {
        width: 100%;
        padding: 16px;
        border-bottom: 1px solid #e5edf8;
        background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
        display: flex;
        flex-direction: column;
        gap: 14px;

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
          gap: 8px;
          flex-wrap: wrap;
          align-items: center;

          .collapse-toggle {
            color: $text-color-secondary;
            padding-inline: 10px;
          }

          .toolbar-icon-btn {
            width: 34px;
            min-width: 34px;
            padding-inline: 0;

            :deep(.anticon) {
              transition: transform 0.2s ease;
            }
          }

          .toolbar-icon-btn:hover {
            :deep(.anticon) {
              transform: rotate(40deg);
            }
          }

          .toolbar-icon-btn--animating {
            :deep(.anticon) {
              animation: toolbar-refresh-spin 0.72s linear;
            }
          }
        }

        :deep(.ant-btn-default) {
          background: transparent;
          border-color: rgba($primary-color, 0.38);
          box-shadow: none;
        }

        :deep(.ant-btn-default:hover),
        :deep(.ant-btn-default:focus) {
          background: transparent;
          border-color: rgba($primary-color, 0.55);
          box-shadow: none;
        }

        .search-panel {
          width: 100%;
          overflow: hidden;
        }

        .search-form {
          width: 100%;
          padding: 12px;
          border: 1px solid rgba($primary-color, 0.38);
          background: transparent;

          :deep(.ant-input),
          :deep(.ant-input-affix-wrapper),
          :deep(.ant-select-selector),
          :deep(.ant-picker),
          :deep(.ant-btn-default) {
            background: transparent;
            border-color: rgba($primary-color, 0.38);
            box-shadow: none;
          }

          :deep(.ant-input-affix-wrapper .ant-input) {
            background: transparent;
          }

          :deep(.ant-input:hover),
          :deep(.ant-input:focus),
          :deep(.ant-input-affix-wrapper:hover),
          :deep(.ant-input-affix-wrapper-focused),
          :deep(.ant-select:hover .ant-select-selector),
          :deep(.ant-select-focused .ant-select-selector),
          :deep(.ant-picker:hover),
          :deep(.ant-picker-focused),
          :deep(.ant-btn-default:hover),
          :deep(.ant-btn-default:focus) {
            background: transparent;
            border-color: rgba($primary-color, 0.55);
            box-shadow: none;
          }

          :deep(.ant-form-item) {
            margin-bottom: 0;
          }

          :deep(.ant-form-item-label > label) {
            height: 22px;
            font-size: 12px;
            color: $text-color-secondary;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item) {
            border: 1px solid rgba($primary-color, 0.42);
            background: rgba($primary-color, 0.14);
            color: $primary-600;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='critical']) {
            border-color: rgba(245, 34, 45, 0.45);
            background: rgba(245, 34, 45, 0.14);
            color: #cf1322;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='high']) {
            border-color: rgba(250, 140, 22, 0.45);
            background: rgba(250, 140, 22, 0.14);
            color: #d46b08;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='medium']),
          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='low']) {
            border-color: rgba(114, 46, 209, 0.45);
            background: rgba(114, 46, 209, 0.14);
            color: #531dab;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='info']) {
            border-color: rgba(250, 84, 28, 0.45);
            background: rgba(250, 84, 28, 0.14);
            color: #d4380d;
          }

          :deep(.severity-select.ant-select-multiple .ant-select-selection-item[title='unknown']) {
            border-color: rgba(217, 119, 6, 0.45);
            background: rgba(217, 119, 6, 0.14);
            color: #b45309;
          }

          .search-grid {
            display: grid;
            grid-template-columns: repeat(12, minmax(0, 1fr));
            gap: 10px 12px;
          }

          .search-item {
            min-width: 0;
          }

          .search-item.keyword { grid-column: span 3; }
          .search-item.content { grid-column: span 3; }
          .search-item.tags { grid-column: span 2; }
          .search-item.source { grid-column: span 2; }
          .search-item.severity { grid-column: span 2; }
          .search-item.time { grid-column: span 4; }

          .date-range-inline {
            width: 100%;
          }

          .search-footer {
            margin-top: 12px;
            padding-top: 12px;
            border-top: 1px dashed #dbe6f5;
            display: flex;
            justify-content: flex-end;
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

      @media (max-width: 1400px) {
        .table-header-toolbar {
          .search-form {
            .search-grid {
              grid-template-columns: repeat(8, minmax(0, 1fr));
            }

            .search-item.keyword { grid-column: span 4; }
            .search-item.content { grid-column: span 4; }
            .search-item.tags { grid-column: span 4; }
            .search-item.source { grid-column: span 4; }
            .search-item.severity { grid-column: span 4; }
            .search-item.time { grid-column: span 4; }
          }
        }
      }

      @media (max-width: 992px) {
        .table-header-toolbar {
          padding: 12px;

          .toolbar-title {
            min-width: 0;
            width: 100%;
          }

          .toolbar-right {
            width: 100%;
          }

          .search-form {
            .search-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .search-item {
              grid-column: span 1 !important;
            }

            .search-item.time {
              grid-column: span 2 !important;
            }
          }
        }
      }

      @media (max-width: 640px) {
        .table-header-toolbar {
          .search-form {
            padding: 10px;

            .search-grid {
              grid-template-columns: minmax(0, 1fr);
            }

            .search-item,
            .search-item.time {
              grid-column: span 1 !important;
            }

            .search-footer {
              justify-content: stretch;
              :deep(.ant-space) {
                width: 100%;
                justify-content: space-between;
              }
            }
          }
        }
      }
    }

    .cyber-table-scroll {
      :deep(.ant-table-cell) {
        padding: 6px 8px !important;
      }

      .id-cell {
        font-family: 'Monaco', monospace;
        color: $text-color-secondary;
        display: inline-block;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      
      .poc-identity {
        .primary-name {
          font-size: 14px;
          font-weight: 500;
          color: #3182ce;
          cursor: pointer;
          margin-bottom: 4px;
          &:hover { text-decoration: underline; color: #2b6cb0; }
        }
      }

      .tags-cell {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        .tags-empty { color: $text-color-secondary; font-size: 12px; }

        .table-filter-tag {
          cursor: pointer;
          user-select: none;
          transition: opacity 0.2s ease;

          &:hover {
            opacity: 0.78;
          }
        }

        :deep(.ant-tag) {
          margin-inline-end: 0;
          margin-bottom: 0;
        }
      }

      .severity-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: 600;
        gap: 6px;
        .badge-dot { width: 6px; height: 6px; border-radius: 50%; }
        
        &.critical { color: #f56565; background: #fff5f5; .badge-dot { background: #f56565; } }
        &.high { color: #ed8936; background: #fffaf0; .badge-dot { background: #ed8936; } }
        &.medium { color: #4299e1; background: #ebf8ff; .badge-dot { background: #4299e1; } }
        &.low { color: #48bb78; background: #f0fff4; .badge-dot { background: #48bb78; } }
      }

    }
  }
}

.poc-detail-modal {
  display: flex;
  flex-direction: column;
  gap: 20px;

  .detail-header {
    display: flex;
    flex-direction: column;
    gap: 12px;

    .detail-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .detail-title {
      font-size: 20px;
      font-weight: 600;
      color: $text-color;
    }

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

    .detail-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;

      :deep(.ant-tag) {
        margin-inline-end: 0;
        margin-bottom: 0;
      }
    }
  }

  .detail-grid {
    display: grid;
    grid-template-columns: 300px 1fr;
    gap: 20px;
  }

  .detail-left {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .detail-right {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .detail-section-title {
    font-size: 13px;
    font-weight: 600;
    color: $text-color;
    margin-bottom: 8px;
  }

  .detail-desc {
    p {
      margin: 0 0 12px;
      color: $text-color;
      line-height: 1.6;
    }
  }

  .inline-edit-descriptions {
    :deep(.ant-descriptions-item-content) {
      vertical-align: middle;
    }
  }

  .detail-references {
    ul {
      margin: 0;
      padding-left: 18px;
    }
    li {
      margin-bottom: 4px;
      a {
        color: $primary-color;
        word-break: break-all;
      }
    }

    .detail-empty-reference {
      margin: 0;
      color: $text-color-secondary;
      font-size: 13px;
      line-height: 1.5;
    }
  }

  .detail-code-editor {
    height: 520px;
    max-height: 78vh;
    border-radius: 0;
    border: 1px solid #1e293b;
    overflow: hidden;

    :deep(.cm-editor) {
      height: 100%;
    }

    :deep(.cm-scroller) {
      font-family: 'Consolas', monospace;
      font-size: 12px;
    }
  }

  .detail-code-editor--editing {
    :deep(.cm-content) {
      cursor: text;
    }
  }

  .detail-empty {
    text-align: center;
    color: $text-color-secondary;
    padding: 24px 0;
  }
}

.create-poc-modal {
  .create-poc-form {
    margin-bottom: 6px;

    :deep(.ant-form-item) {
      margin-bottom: 8px;
    }

  }

  .create-poc-hint {
    margin-bottom: 10px;
    color: $text-color-secondary;
    font-size: 12px;
  }

  .create-code-editor {
    height: 520px;

    :deep(.cm-editor) {
      height: 100%;
    }
  }
}

.search-panel-enter-active,
.search-panel-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
  transform-origin: top;
}

.search-panel-enter-from,
.search-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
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

@keyframes toolbar-refresh-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>

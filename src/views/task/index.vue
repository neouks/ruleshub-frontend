<template>
  <PageContainer>
    <template #actions>
      <a-button type="primary" @click="createModalVisible = true">
        <template #icon><plus-outlined /></template>
        创建新任务
      </a-button>
    </template>

    <CyberCard class="task-table-card" :body-style="{ padding: 0 }">
      <template #extra>
        <div class="filter-header">
          <a-radio-group v-model:value="statusFilter" size="small" button-style="solid">
            <a-radio-button value="all">全部</a-radio-button>
            <a-radio-button value="running">进行中</a-radio-button>
            <a-radio-button value="completed">已完成</a-radio-button>
            <a-radio-button value="failed">失败</a-radio-button>
          </a-radio-group>
          <a-input-search
            v-model:value="keyword"
            placeholder="搜索任务 ID / 目标..."
            style="width: 240px; margin-left: 16px"
            size="small"
          />
        </div>
      </template>

      <a-table
        :columns="tableColumns"
        :data-source="filteredData"
        row-key="id"
        :loading="loading"
        @resizeColumn="handleResizeColumn"
        size="middle"
        class="cyber-table"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'type'">
            <div class="type-cell">
              <radar-chart-outlined v-if="record.type === 'poc'" class="type-icon poc" />
              <scan-outlined v-else class="type-icon fingerprint" />
              <span>{{ record.type === 'poc' ? 'POC 扫描' : '指纹探测' }}</span>
            </div>
          </template>
          <template v-else-if="column.key === 'target'">
            <code class="target-url">{{ record.target }}</code>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-badge :status="getStatusBadge(record.status)" :text="getStatusText(record.status)" />
          </template>
          <template v-else-if="column.key === 'result'">
            <span :class="['result-text', record.status]">
              {{ record.result || (record.status === 'running' ? '正在分析...' : '-') }}
            </span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a class="action-btn" @click="handleViewReport(record)">查看报告</a>
              <a-divider type="vertical" />
              <a class="action-btn delete" @click="handleStopTask(record)">停止</a>
            </a-space>
          </template>
        </template>
      </a-table>
    </CyberCard>

    <!-- Create Task Modal -->
    <a-modal
      v-model:open="createModalVisible"
      title="配置新扫描任务"
      @ok="handleCreateTask"
      :confirm-loading="creating"
      width="560px"
    >
      <a-form layout="vertical">
        <a-form-item label="任务类型" required>
          <a-radio-group v-model:value="newTask.type" block>
            <a-radio-button value="poc" style="width: 50%; text-align: center">POC 扫描</a-radio-button>
            <a-radio-button value="fingerprint" style="width: 50%; text-align: center">指纹探测</a-radio-button>
          </a-radio-group>
        </a-form-item>
        <a-form-item label="探测规则 (Rule ID)" required>
          <a-select v-model:value="newTask.rule_id" placeholder="请选择或输入规则 ID" show-search>
            <a-select-option value="rule-1">React Server Components RCE</a-select-option>
            <a-select-option value="rule-2">Apache HTTP Fingerprint</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="探测目标 (Target URL/IP)" required>
          <a-textarea v-model:value="newTask.target" placeholder="支持批量输入，每行一个目标" :rows="4" />
        </a-form-item>
      </a-form>
    </a-modal>
  </PageContainer>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { message, Modal } from 'ant-design-vue';
import { PlusOutlined, RadarChartOutlined, ScanOutlined } from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import { createTask, getTaskDetail } from '@/api/task';
import { useResizableTableColumns } from '@/utils/tableResizable';
import type { TaskRequest } from '@/types/api';

type TaskType = TaskRequest['type'];
type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'unknown';

interface TaskRow {
  id: string;
  type: TaskType;
  target: string;
  rule_id: string;
  status: TaskStatus;
  result: string;
  createdAt: string;
}

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_COUNT = 20;
const TERMINAL_STATUS = new Set<TaskStatus>(['completed', 'failed']);

const loading = ref(false);
const statusFilter = ref<'all' | TaskStatus>('all');
const keyword = ref('');
const data = ref<TaskRow[]>([]);
const pollTimerMap = new Map<string, number>();

const columns = [
  { title: '任务类型', key: 'type', width: 140 },
  { title: '探测目标', key: 'target' },
  { title: '状态', key: 'status', width: 120 },
  { title: '探测结果', key: 'result', width: 180 },
  { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt', width: 180 },
  { title: '操作', key: 'action', width: 150, align: 'right' },
];
const { tableColumns, handleResizeColumn } = useResizableTableColumns(computed(() => columns));

const filteredData = computed(() => {
  const nextKeyword = keyword.value.trim().toLowerCase();
  return data.value.filter((item) => {
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) {
      return false;
    }
    if (!nextKeyword) return true;
    return item.id.toLowerCase().includes(nextKeyword) || item.target.toLowerCase().includes(nextKeyword);
  });
});

const getStatusBadge = (status: string) => {
  const map: any = {
    completed: 'success',
    running: 'processing',
    failed: 'error',
    pending: 'default',
    unknown: 'default',
  };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: any = {
    completed: '已完成',
    running: '运行中',
    failed: '失败',
    pending: '排队中',
    unknown: '未知',
  };
  return map[status] || status;
};

const normalizeStatus = (status?: string): TaskStatus => {
  const next = (status || '').toLowerCase();
  if (next === 'pending' || next === 'running' || next === 'completed' || next === 'failed') {
    return next;
  }
  return 'unknown';
};

const formatDateTime = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
};

const upsertTask = (nextTask: TaskRow) => {
  const index = data.value.findIndex((item) => item.id === nextTask.id);
  if (index === -1) {
    data.value = [nextTask, ...data.value];
    return;
  }
  const nextList = [...data.value];
  nextList[index] = { ...nextList[index], ...nextTask };
  data.value = nextList;
};

const clearTaskPollTimer = (taskId: string) => {
  const timer = pollTimerMap.get(taskId);
  if (timer) {
    window.clearTimeout(timer);
    pollTimerMap.delete(taskId);
  }
};

const scheduleTaskPoll = (taskId: string, pollCount: number) => {
  clearTaskPollTimer(taskId);
  const timer = window.setTimeout(() => {
    void syncTaskDetail(taskId, pollCount + 1);
  }, POLL_INTERVAL_MS);
  pollTimerMap.set(taskId, timer);
};

const syncTaskDetail = async (taskId: string, pollCount = 0) => {
  try {
    const detail = await getTaskDetail(taskId);
    const status = normalizeStatus(detail.status);
    upsertTask({
      id: detail.id || taskId,
      type: detail.type === 'fingerprint' ? 'fingerprint' : 'poc',
      target: detail.target || '',
      rule_id: detail.rule_id || '',
      status,
      result: detail.result || detail.error || '',
      createdAt: formatDateTime(detail.created_at),
    });

    if (!TERMINAL_STATUS.has(status) && pollCount < MAX_POLL_COUNT) {
      scheduleTaskPoll(taskId, pollCount);
      return;
    }
    clearTaskPollTimer(taskId);
  } catch (error) {
    if (pollCount < MAX_POLL_COUNT) {
      scheduleTaskPoll(taskId, pollCount);
      return;
    }
    clearTaskPollTimer(taskId);
  }
};

const createModalVisible = ref(false);
const creating = ref(false);
const newTask = ref<TaskRequest>({
  type: 'poc',
  rule_id: '',
  target: '',
});

const resetNewTask = () => {
  newTask.value = {
    type: 'poc',
    rule_id: '',
    target: '',
  };
};

const handleCreateTask = async () => {
  const payload: TaskRequest = {
    type: newTask.value.type,
    rule_id: newTask.value.rule_id.trim(),
    target: newTask.value.target.trim(),
  };
  if (!payload.rule_id || !payload.target) {
    message.warning('请补全任务参数');
    return;
  }

  creating.value = true;
  try {
    const res = await createTask(payload);
    const taskId = String(res?.task_id || '');
    if (!taskId) {
      throw new Error('服务端未返回任务 ID');
    }

    upsertTask({
      id: taskId,
      type: payload.type,
      target: payload.target,
      rule_id: payload.rule_id,
      status: normalizeStatus(res?.status || 'pending'),
      result: '',
      createdAt: formatDateTime(new Date().toISOString()),
    });
    message.success('任务创建成功');
    createModalVisible.value = false;
    resetNewTask();
    void syncTaskDetail(taskId);
  } catch (err: any) {
    message.error(`创建失败: ${err?.response?.data?.msg || err?.message || '未知错误'}`);
  } finally {
    creating.value = false;
  }
};

const handleViewReport = (record: TaskRow) => {
  Modal.info({
    title: `任务报告 - ${record.id}`,
    content: record.result || '暂无结果',
    width: 760,
  });
};

const handleStopTask = (record: TaskRow) => {
  message.info(`任务 ${record.id} 暂不支持停止（后端未提供接口）`);
};

onBeforeUnmount(() => {
  pollTimerMap.forEach((timer) => window.clearTimeout(timer));
  pollTimerMap.clear();
});
</script>

<style lang="scss" scoped>
.filter-header { display: flex; align-items: center; }

.type-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  .type-icon {
    font-size: 16px;
    &.poc { color: #f5222d; }
    &.fingerprint { color: #1890ff; }
  }
}

.target-url { font-family: monospace; background: #f1f4f9; padding: 2px 4px; border-radius: 2px; }

.result-text {
  font-size: 13px;
  &.completed { color: #52c41a; font-weight: 500; }
  &.failed { color: #f5222d; }
}

.action-btn {
  font-size: 13px;
  &.delete { color: #f5222d; }
  &:hover { opacity: 0.8; }
}
</style>

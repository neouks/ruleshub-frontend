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
          <a-input-search placeholder="搜索任务 ID / 目标..." style="width: 240px; margin-left: 16px" size="small" />
        </div>
      </template>

      <a-table
        :columns="tableColumns"
        :data-source="data"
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
              <a class="action-btn">查看报告</a>
              <a-divider type="vertical" />
              <a class="action-btn delete">停止</a>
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
import { computed, ref } from 'vue';
import { message } from 'ant-design-vue';
import { PlusOutlined, RadarChartOutlined, ScanOutlined } from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import { createTask } from '@/api/task';
import { useResizableTableColumns } from '@/utils/tableResizable';

const loading = ref(false);
const statusFilter = ref('all');

const data = ref([
  { id: '1', type: 'poc', target: 'http://110.42.236.1:8080', status: 'completed', result: '发现高危POC', createdAt: '2024-01-20 10:00' },
  { id: '2', type: 'fingerprint', target: 'https://security.org', status: 'running', result: '', createdAt: '2024-01-20 11:30' },
  { id: '3', type: 'poc', target: '10.0.0.5', status: 'failed', result: '连接超时', createdAt: '2024-01-19 15:45' },
]);

const columns = [
  { title: '任务类型', key: 'type', width: 140 },
  { title: '探测目标', key: 'target' },
  { title: '状态', key: 'status', width: 120 },
  { title: '探测结果', key: 'result', width: 180 },
  { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt', width: 180 },
  { title: '操作', key: 'action', width: 150, align: 'right' },
];
const { tableColumns, handleResizeColumn } = useResizableTableColumns(computed(() => columns));

const getStatusBadge = (status: string) => {
  const map: any = { completed: 'success', running: 'processing', failed: 'error', pending: 'default' };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: any = { completed: '已完成', running: '运行中', failed: '失败', pending: '排队中' };
  return map[status] || status;
};

// Create Task Logic
const createModalVisible = ref(false);
const creating = ref(false);
const newTask = ref({ type: 'poc', rule_id: '', target: '' });

const handleCreateTask = async () => {
  if (!newTask.value.rule_id || !newTask.value.target) {
    message.warning('请补全任务参数');
    return;
  }
  
  creating.value = true;
  try {
    await createTask(newTask.value);
    message.success('任务创建成功');
    createModalVisible.value = false;
  } catch (err: any) {
    message.error(`创建失败: ${err.message}`);
  } finally {
    creating.value = false;
  }
};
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

<template>
  <PageContainer custom-class="dashboard-page">
    <template #header>
      <div class="page-title-wrap">
        <h2 class="page-title">态势总览</h2>
        <p class="page-subtitle">POC规则、指纹资产与扫描节点运行概览</p>
      </div>
    </template>

    <template #actions>
      <a-radio-group v-model:value="timeRange" size="small" button-style="solid">
        <a-radio-button value="7d">近 7 天</a-radio-button>
        <a-radio-button value="30d">近 30 天</a-radio-button>
      </a-radio-group>
    </template>

    <div class="dashboard-stats-grid">
      <StatMiniCard
        v-for="item in stats"
        :key="item.key"
        :label="item.title"
        :value="item.value"
        :unit="item.unit"
        :trend="item.trend"
        trend-label="较上月"
        class="cyber-stat-card"
        @click="handleStatClick(item)"
      >
        <template #icon>
          <component :is="item.icon" class="stat-icon" :style="{ color: item.color }" />
        </template>
      </StatMiniCard>
    </div>

    <div class="dashboard-middle-row">
      <CyberCard title="POC 严重程度分布" class="trend-card">
        <div id="poc-donut-chart" class="chart-box"></div>
      </CyberCard>

      <CyberCard title="最新 POC" class="alert-card" :body-style="{ padding: 0 }">
        <template #extra>
          <a class="header-link" @click.prevent="handleOpenPocList">更多 <right-outlined /></a>
        </template>
        <div class="alert-feed">
          <div v-for="item in recentPocs" :key="item.id" class="alert-item">
            <div class="item-content">
              <div class="item-title">{{ item.name }}</div>
              <div class="item-meta">
                <span class="time">{{ item.date }}</span>
                <span class="type">{{ item.type }}</span>
              </div>
            </div>
            <div class="item-tag">
              <a-tag :color="getSeverityColor(item.severity)">{{ getSeverityText(item.severity) }}</a-tag>
            </div>
          </div>
          <div v-if="!recentPocs.length" class="alert-empty">暂无数据</div>
        </div>
      </CyberCard>
    </div>

    <CyberCard title="节点扫描状态" class="node-monitor-card" :body-style="{ padding: 0 }">
      <a-table
        :columns="nodeTableColumns"
        :data-source="nodeData"
        :pagination="false"
        @resizeColumn="handleNodeResizeColumn"
        size="middle"
        class="cyber-dashboard-table"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'load'">
            <div class="load-cell">
              <span class="load-text">{{ record.load }}</span>
            </div>
          </template>
          <template v-else-if="column.key === 'status'">
            <span class="status-text" :class="record.status === '运行中' ? 'running' : 'idle'">{{ record.status }}</span>
          </template>
        </template>
      </a-table>
    </CyberCard>
  </PageContainer>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, nextTick, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { Chart } from '@antv/g2';
import {
  RightOutlined,
  SecurityScanOutlined,
  FileSearchOutlined,
  ScanOutlined,
  DashboardOutlined,
  RadarChartOutlined,
} from '@ant-design/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import CyberCard from '@/components/CyberCard.vue';
import StatMiniCard from '@/components/StatMiniCard.vue';
import { getDashboardStats } from '@/api/dashboard';
import { listPocs } from '@/api/poc';
import { useResizableTableColumns } from '@/utils/tableResizable';
import type { PocSeverityStat, POC } from '@/types/api';

const timeRange = ref('7d');
const router = useRouter();

type DashboardRouteName = 'POC' | 'Fingerprint' | 'Dictionary';

interface DashboardStatItem {
  key: string;
  title: string;
  value: number;
  targetValue: number;
  trend: number;
  unit: string;
  icon: any;
  color: string;
  routeName: DashboardRouteName;
}

interface RecentPocItem {
  id: string;
  name: string;
  severity: string;
  date: string;
  type: string;
}

const stats = ref<DashboardStatItem[]>([
  { key: 'poc_total', title: 'POC 总数', value: 0, targetValue: 0, trend: 12, unit: '条', icon: SecurityScanOutlined, color: '#2563eb', routeName: 'POC' },
  { key: 'poc_new', title: '近7天新增POC', value: 0, targetValue: 0, trend: 5, unit: '条', icon: FileSearchOutlined, color: '#ea580c', routeName: 'POC' },
  { key: 'fp_total', title: '产品指纹库', value: 0, targetValue: 0, trend: -2, unit: '条', icon: ScanOutlined, color: '#16a34a', routeName: 'Fingerprint' },
  { key: 'fp_new', title: '近7天新增指纹', value: 0, targetValue: 0, trend: 20, unit: '条', icon: DashboardOutlined, color: '#dc2626', routeName: 'Fingerprint' },
  { key: 'dict_total', title: '字典总数', value: 0, targetValue: 0, trend: 8, unit: '个', icon: RadarChartOutlined, color: '#0ea5e9', routeName: 'Dictionary' },
]);

let donutChart: Chart | null = null;
let statsAnimationFrame = 0;

const stopStatsAnimation = () => {
  if (!statsAnimationFrame) return;
  cancelAnimationFrame(statsAnimationFrame);
  statsAnimationFrame = 0;
};

const animateStatsToTarget = () => {
  stopStatsAnimation();
  const startTime = performance.now();
  const duration = 900;
  const startValues = stats.value.map((item) => Number(item.value || 0));
  const targetValues = stats.value.map((item) => Number(item.targetValue || 0));

  const tick = (now: number) => {
    const progress = Math.min((now - startTime) / duration, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    stats.value = stats.value.map((item, index) => ({
      ...item,
      value: Math.round(startValues[index] + (targetValues[index] - startValues[index]) * easedProgress),
    }));
    if (progress < 1) {
      statsAnimationFrame = requestAnimationFrame(tick);
      return;
    }
    statsAnimationFrame = 0;
  };

  statsAnimationFrame = requestAnimationFrame(tick);
};

const handleStatClick = (item: DashboardStatItem) => {
  if (!item?.routeName) return;
  router.push({ name: item.routeName });
};

const handleOpenPocList = () => {
  router.push({ name: 'POC' });
};

const normalizeSeverity = (severity?: string) => {
  const normalized = (severity || 'unknown').toLowerCase();
  if (['critical', 'high', 'medium', 'low', 'info', 'unknown'].includes(normalized)) {
    return normalized;
  }
  return 'unknown';
};

const normalizeSeverityStats = (statsData: unknown): PocSeverityStat[] => {
  const summary: Record<string, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    unknown: 0,
  };
  const addItem = (severity: unknown, count: unknown) => {
    const nextCount = Number(count || 0);
    if (!Number.isFinite(nextCount) || nextCount <= 0) return;
    const key = normalizeSeverity(typeof severity === 'string' ? severity : 'unknown');
    summary[key] += nextCount;
  };

  if (Array.isArray(statsData)) {
    statsData.forEach((item: any) => addItem(item?.severity, item?.count));
  } else if (statsData && typeof statsData === 'object') {
    Object.entries(statsData as Record<string, unknown>).forEach(([severity, count]) => addItem(severity, count));
  }

  return Object.entries(summary)
    .filter(([, count]) => count > 0)
    .map(([severity, count]) => ({ severity, count }));
};

const formatDateTime = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const mapRecentPocItem = (item: POC): RecentPocItem => ({
  id: item.id || item.template_id || item.info?.name || '-',
  name: item.info?.name || item.template_id || '未命名POC',
  severity: normalizeSeverity(item.info?.severity),
  date: formatDateTime(item.updated_at || item.created_at),
  type: item.template_id || '-',
});

const fetchRecentPocs = async () => {
  try {
    const res: any = await listPocs({
      page: 1,
      page_size: 4,
      sort_field: 'updated_at',
      sort_order: 'descend',
    });
    const payload = res?.data ?? res ?? {};
    const source = Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload.data?.items)
        ? payload.data.items
        : [];
    recentPocs.value = source.slice(0, 4).map((item: POC) => mapRecentPocItem(item));
  } catch (error) {
    console.error('Failed to fetch recent pocs', error);
    recentPocs.value = [];
  }
};

const fetchStats = async () => {
  try {
    const res: any = await getDashboardStats();
    const payload = res?.data ?? res ?? {};
    const nextTargets = [
      Number(payload.poc_count || 0),
      Number(payload.new_pocs_last_7_days || 0),
      Number(payload.fingerprint_count || 0),
      Number(payload.new_fingerprints_last_7_days || 0),
      Number(payload.dictionary_count || 0),
    ];
    stats.value = stats.value.map((item, index) => ({
      ...item,
      targetValue: nextTargets[index] || 0,
    }));
    animateStatsToTarget();
    const severityStats = normalizeSeverityStats(payload.poc_severity_stats);
    nextTick(() => {
      renderDonutChart(severityStats);
    });
  } catch (error) {
    console.error('Failed to fetch dashboard stats', error);
  }
};

const recentPocs = ref<RecentPocItem[]>([]);

const nodeColumns = [
  { title: '节点名称', dataIndex: 'name', key: 'name' },
  { title: 'IP地址', dataIndex: 'ip', key: 'ip' },
  { title: '当前任务', dataIndex: 'task', key: 'task' },
  { title: '负载', dataIndex: 'load', key: 'load', width: 100 },
  { title: '状态', dataIndex: 'status', key: 'status', align: 'right' },
];
const { tableColumns: nodeTableColumns, handleResizeColumn: handleNodeResizeColumn } = useResizableTableColumns(computed(() => nodeColumns));

const nodeData = [
  { key: '1', name: '北京扫描集群-01', ip: '192.168.1.101', task: 'Web POC 全量扫描', load: '45%', status: '运行中' },
  { key: '2', name: '上海扫描集群-02', ip: '192.168.1.102', task: '主机弱口令检测', load: '12%', status: '空闲' },
];

const getSeverityText = (sev: string) => {
  const map: any = { critical: '严重', high: '高危', medium: '中危', low: '低危', info: '信息', unknown: '未知' };
  return map[sev] || sev;
};

const getSeverityColor = (sev: string) => {
  const map: any = { critical: 'red', high: 'orange', medium: 'blue', low: 'green', info: 'gray', unknown: 'default' };
  return map[sev] || 'default';
};

const buildDonutData = (stats: PocSeverityStat[]) => {
  const colorMap: Record<string, string> = {
    critical: '#dc2626',
    high: '#ea580c',
    medium: '#2563eb',
    low: '#16a34a',
    info: '#94a3b8',
    unknown: '#cbd5e1',
  };
  return stats
    .filter((item) => Number(item.count) > 0)
    .map((item) => ({
      type: getSeverityText(normalizeSeverity(item.severity)),
      value: Number(item.count),
      color: colorMap[normalizeSeverity(item.severity)] || '#94a3b8',
    }));
};

const renderDonutChart = (severityStats: PocSeverityStat[]) => {
  if (donutChart) {
    donutChart.destroy();
    donutChart = null;
  }
  const data = buildDonutData(severityStats);
  if (!data.length) return;
  donutChart = new Chart({
    container: 'poc-donut-chart',
    autoFit: true,
    height: 320,
  });

  donutChart.coordinate({ type: 'theta', innerRadius: 0.55 });

  donutChart
    .interval()
    .data(data)
    .encode('y', 'value')
    .encode('color', 'type')
    .scale('color', {
      domain: data.map((item) => item.type),
      range: data.map((item) => item.color),
    })
    .legend('color', { position: 'right', layout: { justifyContent: 'center' } })
    .label({
      text: 'type',
      position: 'outside',
      fontSize: 11,
    })
    .animate({
      enter: { type: 'fadeIn', duration: 700 },
      update: { type: 'morphing', duration: 420 },
    })
    .tooltip({ showMarkers: false });

  donutChart.render();
};

onMounted(() => {
  fetchStats();
  fetchRecentPocs();
});

onBeforeUnmount(() => {
  stopStatsAnimation();
  if (!donutChart) return;
  donutChart.destroy();
  donutChart = null;
});
</script>

<style lang="scss" scoped>
.dashboard-page {
  .page-title-wrap {
    display: flex;
    flex-direction: column;
    gap: 2px;

    .page-title {
      margin: 0;
      font-size: 22px;
      font-weight: 700;
      color: $text-color;
    }

    .page-subtitle {
      margin: 0;
      font-size: 13px;
      color: $text-color-secondary;
    }
  }
}

.dashboard-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 16px;
  margin-bottom: 22px;

  .cyber-stat-card {
    cursor: pointer;
  }
}

.dashboard-middle-row {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr);
  gap: 20px;
  margin-bottom: 22px;

  .trend-card {
    .chart-box {
      min-height: 320px;
      height: 320px;
    }
  }

  .alert-card {
    .alert-feed {
      .alert-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 16px;
        border-bottom: 1px solid #ecf2fb;
        transition: background-color 0.2s ease;

        &:hover {
          background: #f8fbff;
        }

        &:last-child {
          border-bottom: none;
        }

        .item-content {
          flex: 1;
          min-width: 0;

          .item-title {
            font-size: 14px;
            font-weight: 500;
            color: $text-color;
            margin-bottom: 4px;
            @include text-ellipsis;
          }

          .item-meta {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            font-size: 12px;
            color: $text-color-secondary;
          }
        }
      }

      .alert-empty {
        padding: 20px 16px;
        text-align: center;
        font-size: 13px;
        color: $text-color-secondary;
      }
    }
  }
}

.cyber-dashboard-table {
  :deep(.ant-table-tbody > tr > td) {
    padding-top: 6px;
    padding-bottom: 6px;
  }
}

.status-text {
  font-weight: 600;

  &.running {
    color: $primary-color;
  }

  &.idle {
    color: $text-color-muted;
  }
}

.header-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: $primary-color;
  cursor: pointer;
}

@media (max-width: 1280px) {
  .dashboard-middle-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .dashboard-page {
    .page-title-wrap {
      .page-title {
        font-size: 19px;
      }
    }
  }

  .dashboard-stats-grid {
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
  }

  .dashboard-middle-row {
    .trend-card {
      .chart-box {
        height: 280px;
        min-height: 280px;
      }
    }

    .alert-card {
      .alert-feed {
        .alert-item {
          padding: 12px;
        }
      }
    }
  }
}
</style>

import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
    {
        path: '/login',
        name: 'Login',
        component: () => import('@/views/login/index.vue'),
        meta: { title: 'Login' },
    },
    {
        path: '/',
        name: 'Layout',
        component: () => import('@/layouts/DefaultLayout.vue'),
        redirect: '/dashboard',
        children: [
            {
                path: 'dashboard',
                name: 'Dashboard',
                component: () => import('@/views/dashboard/index.vue'),
                meta: { title: '数据看板', icon: 'DashboardOutlined' },
            },
            {
                path: 'poc',
                name: 'POC',
                component: () => import('@/views/poc/list.vue'),
                meta: { title: 'POC列表', icon: 'SecurityScanOutlined' },
            },
            {
                path: 'poc/:id',
                name: 'POCDetail',
                component: () => import('@/views/poc/detail.vue'),
                meta: { title: 'POC详情', icon: 'FileTextOutlined', hidden: true }, // hidden: true if you have a sidebar menu that reads routes
            },
            {
                path: 'fingerprint',
                name: 'Fingerprint',
                component: () => import('@/views/fingerprint/index.vue'),
                meta: { title: '产品指纹', icon: 'FingerprintOutlined' },
            },
            {
                path: 'dictionary',
                name: 'Dictionary',
                component: () => import('@/views/dictionary/index.vue'),
                meta: { title: '字典管理', icon: 'BookOutlined' },
            },
            {
                path: 'task',
                name: 'Task',
                component: () => import('@/views/task/index.vue'),
                meta: { title: '扫描任务', icon: 'SendOutlined' },
            },
        ],
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('token');
    if (to.name !== 'Login' && !token) {
        next({ name: 'Login' });
    } else if (to.name === 'Login' && token) {
        next({ name: 'Dashboard' });
    } else {
        next();
    }
});

export default router;

<template>
  <div class="login-container">
    <div class="background-decor">
      <div class="circle circle-1"></div>
      <div class="circle circle-2"></div>
    </div>
    
    <div class="login-card">
      <div class="login-header">
        <h1 class="title">规则聚合平台</h1>
        <p class="subtitle">POC管理与扫描系统</p>
      </div>

      <a-form
        :model="loginForm"
        name="login"
        class="login-form"
        @finish="handleLogin"
      >
        <a-form-item
          name="username"
          :rules="[{ required: true, message: '请输入用户名！' }]"
        >
          <a-input
            v-model:value="loginForm.username"
            placeholder="用户名"
            size="large"
          >
            <template #prefix><user-outlined /></template>
          </a-input>
        </a-form-item>

        <a-form-item
          name="password"
          :rules="[{ required: true, message: '请输入密码！' }]"
        >
          <a-input-password
            v-model:value="loginForm.password"
            placeholder="密码"
            size="large"
          >
            <template #prefix><lock-outlined /></template>
          </a-input-password>
        </a-form-item>

        <a-form-item>
          <a-button
            type="primary"
            html-type="submit"
            class="login-button"
            size="large"
            :loading="loading"
            block
          >
            登录
          </a-button>
        </a-form-item>
      </a-form>

      <div class="login-footer">
        <p>&copy; 2023 RulesHub 安全团队</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import { UserOutlined, LockOutlined } from '@ant-design/icons-vue';
import { useUserStore } from '../../store/user';
import request from '../../api/request';

const router = useRouter();
const userStore = useUserStore();
const loading = ref(false);

const loginForm = reactive({
  username: '',
  password: '',
});

const handleLogin = async () => {
  loading.value = true;
  try {
    const res: any = await request.post('/login', loginForm);
    if (res.code === 200) {
      userStore.setToken(res.data.token);
      message.success('Login successful!');
      router.push('/dashboard');
    } else {
      message.error(res.msg || 'Login failed');
    }
  } catch (error: any) {
    console.error('Login failed', error);
    const errorMsg = error.response?.data?.msg || 'Invalid username or password';
    message.error(errorMsg);
  } finally {
    loading.value = false;
  }
};
</script>

<style lang="scss" scoped>
.login-container {
  height: 100vh;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #0f172a;
  overflow: hidden;
  position: relative;

  .background-decor {
    position: absolute;
    width: 100%;
    height: 100%;
    
    .circle {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      z-index: 1;

      &-1 {
        width: 400px;
        height: 400px;
        background: rgba($primary-color, 0.3);
        top: -100px;
        right: -100px;
      }

      &-2 {
        width: 300px;
        height: 300px;
        background: rgba($success-color, 0.2);
        bottom: -50px;
        left: -50px;
      }
    }
  }

  .login-card {
    width: 400px;
    padding: 48px;
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 24px;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    z-index: 10;
    text-align: center;

    .login-header {
      margin-bottom: 40px;
      
      .title {
        color: #fff;
        font-size: 32px;
        font-weight: 800;
        margin-bottom: 8px;
        letter-spacing: -0.025em;
      }

      .subtitle {
        color: rgba(255, 255, 255, 0.5);
        font-size: 14px;
      }
    }

    .login-form {
      :deep(.ant-input-affix-wrapper) {
        background: rgba(255, 255, 255, 0.05);
        border-color: rgba(255, 255, 255, 0.1);
        color: #fff;
        
        .ant-input {
          background: transparent;
          color: #fff;
          &::placeholder {
            color: rgba(255, 255, 255, 0.3);
          }
        }

        .anticon {
          color: rgba(255, 255, 255, 0.5);
        }

        // Fixed selector issues
        &.ant-input-affix-wrapper-focused,
        &:hover {
          border-color: $primary-color;
        }
      }

      .login-button {
        height: 48px;
        border-radius: 12px;
        font-weight: 600;
        background: $primary-color;
        border: none;
        box-shadow: 0 10px 15px -3px rgba($primary-color, 0.4);

        &:hover {
          transform: translateY(-1px);
          box-shadow: 0 20px 25px -5px rgba($primary-color, 0.5);
        }
      }
    }

    .login-footer {
      margin-top: 32px;
      color: rgba(255, 255, 255, 0.3);
      font-size: 12px;
    }
  }
}
</style>

<script setup lang="ts">
/** 管理员登录页面：提供账号密码输入、提交状态和简短错误提示。 */
import { ref } from 'vue'
import AdminNoticeDialog from '../../components/AdminNoticeDialog.vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const username = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')
const router = useRouter()
const auth = useAuthStore()

async function submit(): Promise<void> {
  errorMessage.value = ''
  if (!username.value.trim() || !password.value) {
    errorMessage.value = '请输入用户名和密码'
    return
  }
  loading.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    password.value = ''
    await router.replace('/home')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-shell">
    <img class="login-backdrop" src="/assets/nanxun-water-town-login.webp" alt="" aria-hidden="true" />
    <div class="login-backdrop-overlay" aria-hidden="true"></div>
    <section class="login-card" aria-labelledby="login-title">
      <header class="login-brand-header">
        <div class="login-logo-frame">
          <img class="login-logo" src="/assets/qianxun-logo.jpg" alt="芊浔民宿标志" />
        </div>
        <div class="login-brand-name">
          <h1 id="login-title" class="login-title">芊浔民宿</h1>
          <span class="login-location">南浔</span>
        </div>
        <p class="login-subtitle">管理后台</p>
      </header>
      <form class="login-form" @submit.prevent="submit">
        <label class="login-visually-hidden" for="username">管理员账号</label>
        <div class="login-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
          <input
            id="username"
            v-model="username"
            autocomplete="username"
            maxlength="60"
            placeholder="管理员账号"
            :aria-invalid="Boolean(errorMessage)"
          />
        </div>
        <label class="login-visually-hidden" for="password">登录密码</label>
        <div class="login-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 5v2"/></svg>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            maxlength="128"
            placeholder="登录密码"
            :aria-invalid="Boolean(errorMessage)"
          />
        </div>
        <button class="primary-button" type="submit" :disabled="loading">
          {{ loading ? '正在登录…' : '登录' }}
        </button>
      </form>
    </section>
    <AdminNoticeDialog finance-theme v-model:message="errorMessage" />
  </main>
</template>

<style scoped>
.login-shell { padding: 28px 18px; }
.login-backdrop-overlay {
  background: linear-gradient(165deg, rgba(233,245,243,.39), rgba(255,248,228,.16) 48%, rgba(15,54,62,.39));
  backdrop-filter: none;
}
.login-card {
  width: min(100%, 458px);
  padding: 40px 44px 44px;
  border-radius: 26px;
  border-color: #ffffffdb;
  background: linear-gradient(155deg, #f0faf9fa, #fff 55%, #fffdf7fa);
  box-shadow: 0 24px 80px #102e3940, 0 2px 12px #0c343812;
}
.login-brand-header { margin-bottom: 30px; }
.login-logo-frame { width: 82px; height: 82px; padding: 5px; border: 1px solid #dabe87; border-radius: 50%; box-shadow: 0 0 0 5px #fff, 0 7px 18px #17434b22; }
.login-logo { border-radius: 50%; }
.login-brand-name { margin-top: 19px; gap: 8px; }
.login-title { color: #184d54; font-size: 27px; letter-spacing: .12em; }
.login-location { background: #fcf4e5; color: #865c29; border: 1px solid #e7cfaa; padding: 4px 6px; }
.login-subtitle { display: flex; gap: 13px; align-items: center; color: #526e72; font-size: 13px; letter-spacing: .23em; margin-top: 10px; }
.login-subtitle::before, .login-subtitle::after { content: ""; width: 36px; height: 1px; background: #cab28a; }
.login-form { gap: 16px; }
.login-field { position: relative; color: #628285; }
.login-field svg { position: absolute; left: 17px; top: 50%; transform: translateY(-50%); width: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; pointer-events: none; }
.login-field:focus-within { color: #1a6d78; }
.login-field input { height: 54px; font-size: 15px; border-color: #d6e3e2; border-radius: 12px; padding: 0 16px 0 50px; }
.login-field input::placeholder { color: #697c80; }
.primary-button { height: 52px; margin-top: 6px; font-size: 16px; border-radius: 12px; background: linear-gradient(110deg,#30858a,#1b5969); box-shadow: 0 6px 14px #1a586c30; }
.primary-button:hover:not(:disabled) { background: #205c66; }
@media (max-width: 500px), (max-height: 620px) {
  .login-card { padding: 28px 24px; }
  .login-logo-frame { width: 66px; height: 66px; }
  .login-brand-header { margin-bottom: 22px; }
  .login-title { font-size: 24px; }
  .login-field input { font-size: 16px; }
}
</style>

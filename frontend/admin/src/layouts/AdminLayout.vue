<script setup lang="ts">
/** 后台壳层，集中提供模块导航、管理员身份和退出入口。 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SidebarIcon from '../components/SidebarIcon.vue'
import FloatingAssistant from '../components/FloatingAssistant.vue'
import OrderVoiceNotification from '../components/OrderVoiceNotification.vue'
import { useAuthStore } from '../stores/auth'
import { formatChineseDate, shanghaiDate } from '../utils/operations'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
// 分组仅决定导航层级，保留原有页面地址。
const groups = [
  { title: '客房管理', icon: 'room', links: [
    ['/rooms', '客房信息'], ['/room-blocks', '封房管理'],
  ] },
  { title: '商城管理', icon: 'orders', links: [
    ['/mall-products', '商品管理'], ['/mall-orders', '商城订单'],
  ] },
  { title: '会员管理', icon: 'members', links: [
    ['/members', '会员列表'], ['/portraits', '顾客画像'], ['/invitations', '邀请记录'], ['/points', '积分流水'],
  ] },
  { title: '渠道管理', icon: 'channels', links: [
    ['/channels', '渠道列表'], ['/creators', '达人管理'],
  ] },
  { title: '财务管理', icon: 'expenses', links: [
    ['/payments', '支付流水'], ['/refunds', '退款流水'], ['/expenses', '经营支出'], ['/reports', '经营报表'],
  ] },
] as const
const activeGroup = computed(() => groups.find(group => group.links.some(([path]) => path === route.path)))
const expanded = shallowRef(activeGroup.value)
const navigation = ref<HTMLElement>()
// 手机端通过抽屉访问完整导航，切换页面后自动收起。
const mobileMenuOpen = ref(false)

// 切换页面时恢复当前分组，同一页面仍允许手动收起或查看其他分组。
watch(() => route.fullPath, () => { expanded.value = activeGroup.value; mobileMenuOpen.value = false })

// 矮屏和横向导航中，让刷新后的选中项和新展开的子菜单可见。
function revealMenu(): void {
  const nav = navigation.value
  const target = nav?.querySelector('.menu-toggle[aria-expanded="true"]')?.parentElement
    ?? nav?.querySelector('a.router-link-active')
  target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
onMounted(revealMenu)

const isPrototypeShell = computed(() =>
  route.path === '/home' || route.path === '/room-calendar' || route.path === '/orders',
)
const beijingDateLabel = formatChineseDate(shanghaiDate(new Date()))

function logout(): void {
  auth.clear()
  void router.replace('/login')
}

function openExternalOrder(): void {
  void router.push({ path: '/orders', query: { calendar_action: 'create' } })
}
</script>

<template>
  <div class="admin-layout" @keydown.esc="mobileMenuOpen = false">
    <button v-if="mobileMenuOpen" class="mobile-nav-backdrop" type="button" aria-label="关闭导航菜单" @click="mobileMenuOpen = false"></button>
    <aside id="admin-navigation" class="admin-sidebar" :class="{ 'is-mobile-open': mobileMenuOpen }">
      <div class="sidebar-brand">
        <img class="sidebar-mark" src="/assets/qianxun-logo.jpg" alt="芊浔民宿标志" />
        <div><strong>芊浔民宿</strong><small>经营管理后台</small></div>
      </div>
      <nav ref="navigation" class="sidebar-nav" aria-label="主导航">
        <RouterLink to="/home" class="sidebar-nav-primary"><SidebarIcon name="overview" />经营总览</RouterLink>
        <RouterLink to="/assistant" class="sidebar-nav-assistant"><SidebarIcon name="assistant" />智能助手</RouterLink>
        <RouterLink to="/room-calendar" class="sidebar-nav-primary"><SidebarIcon name="calendar" />房态日历</RouterLink>
        <RouterLink to="/orders" class="sidebar-nav-primary"><SidebarIcon name="orders" />订单管理</RouterLink>
        <div v-for="group in groups" :key="group.icon" class="menu-group">
          <button
            type="button" class="menu-toggle" :class="{ 'is-active': activeGroup === group }"
            :aria-expanded="expanded === group" :aria-controls="'menu-' + group.icon"
            @click="expanded = expanded === group ? undefined : group"
          >
            <SidebarIcon :name="group.icon" />{{ group.title }}
            <span aria-hidden="true">{{ expanded === group ? '▾' : '▸' }}</span>
          </button>
          <div
            :id="'menu-' + group.icon" class="menu-children" :inert="expanded !== group"
            @transitionend.self="expanded === group && revealMenu()"
          >
            <div>
              <RouterLink v-for="[path, label] in group.links" :key="path" :to="path">{{ label }}</RouterLink>
            </div>
          </div>
        </div>
      </nav>
      <div class="admin-account sidebar-account">
        <img class="account-avatar" src="/assets/qianxun-logo.jpg" alt="芊浔民宿标志" />
        <span class="account-name">{{ auth.admin?.username || 'admin' }}</span>
        <button class="text-button" type="button" @click="logout">退出登录</button>
      </div>
    </aside>

    <div class="admin-main" :class="{ 'admin-main-assistant': route.path === '/assistant' }">
      <header class="admin-topbar" :class="{ 'admin-topbar-dashboard': isPrototypeShell }">
        <button class="mobile-menu-button" type="button" :aria-expanded="mobileMenuOpen" aria-controls="admin-navigation" @click="mobileMenuOpen = !mobileMenuOpen">
          <span aria-hidden="true">☰</span><span>菜单</span>
        </button>
        <div class="topbar-heading">
          <div class="topbar-title-line">
            <strong>{{ $route.meta.title || '经营管理' }}</strong>
            <span v-if="isPrototypeShell" class="beijing-date">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
              北京时间截至：{{ beijingDateLabel }}
            </span>
          </div>
        </div>
        <div v-if="isPrototypeShell" class="topbar-actions">
          <button class="button button-primary" type="button" @click="openExternalOrder">＋ 录入第三方订单</button>
        </div>
      </header>
      <main class="admin-content" :class="{ 'admin-content-dashboard': isPrototypeShell, 'admin-content-assistant': route.path === '/assistant' }"><RouterView /></main>
    </div>
    <FloatingAssistant />
    <OrderVoiceNotification />
  </div>
</template>

<style scoped>
.menu-toggle { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 45px; padding: 0 12px; border: 0; border-radius: 11px; background: transparent; color: var(--qx-primary-dark); font-size: 14px; font-weight: 600; cursor: pointer; text-align: left; }
.menu-toggle span { margin-left: auto; }
.menu-toggle:hover { background: #f3f7f7; }
.menu-toggle.is-active { background: #eaf2f3; }
.menu-toggle.is-active .sidebar-icon { color: var(--qx-primary); }
/* 以实际内容高度展开，折叠时禁止键盘进入隐藏链接。 */
.menu-children { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .2s ease; }
.menu-children[inert] { grid-template-rows: 0fr; }
.menu-children > div { min-height: 0; overflow: hidden; padding-left: 24px; }
@media (max-width: 850px) {
  /* 仅让横向菜单内部滚动，避免展开分组撑宽整个页面。 */
  .admin-sidebar { min-width: 0; }
  .sidebar-nav { align-items: flex-start; }
  .menu-group { flex: none; white-space: nowrap; }
  .menu-toggle { min-height: 39px; padding: 0 10px; }
}
@media (max-width: 560px) {
  .menu-toggle { gap: 6px; padding: 0 7px; font-size: 11px; }
}
@media (prefers-reduced-motion: reduce) {
  .menu-children { transition: none; }
}

.admin-sidebar { border-color: #dce8e7; background: linear-gradient(175deg, #f4faf9, #fff 33%, #fff 85%, #f4f8f7); }
.sidebar-mark { border-color: #dec79e; box-shadow: 0 0 0 3px #fff, 0 4px 12px #325e601c; }
.sidebar-brand strong { color: #184e56; letter-spacing: .1em; }
.sidebar-brand small { color: #687c7c; letter-spacing: .14em; }
.sidebar-nav a, .menu-toggle { transition: background .18s, color .18s; }
.sidebar-nav a.router-link-active, .sidebar-nav a.sidebar-nav-assistant.router-link-active {
  color: #155665;
  background: linear-gradient(100deg, #d7eeeb, #edf6f5);
  box-shadow: inset 3px 0 #247a83;
}
.sidebar-nav a.router-link-active .sidebar-icon { color: #196c76; }
.menu-toggle.is-active { background: #f0f6f6; }
.menu-toggle span { font-size: 0; width: 7px; height: 7px; border: solid #729296; border-width: 0 1.5px 1.5px 0; transform: rotate(-45deg); transition: transform .2s; }
.menu-toggle[aria-expanded="true"] span { transform: rotate(45deg); }
.sidebar-account { background: #fff; border-color: #dde9e7; box-shadow: 0 4px 15px #264f5009; }
.admin-topbar { border-color: #dce7e6; background: #fff; }
.topbar-title-line strong { color: #163f46; letter-spacing: .05em; }
.beijing-date { color: #546d70; background: #f3f8f8; border-color: #e2eded; }
.topbar-actions .button-primary { border: 0; border-radius: 10px; background: linear-gradient(115deg, #318793, #216573); box-shadow: 0 4px 10px #205e7024; }
.topbar-actions .button-primary:hover { filter: brightness(.94); }
@media (min-width: 851px) {
  .sidebar-brand { padding-bottom: 21px; margin-bottom: 16px; border-bottom: 1px solid #deeae8; }
  .sidebar-brand strong { font-size: 19px; }
  .sidebar-mark { width: 46px; height: 46px; }
  .sidebar-nav { min-height: 0; padding-bottom: 10px; }
  .sidebar-nav a.sidebar-nav-assistant:not(.router-link-active):not(:hover) { background: #faf6ed; color: #75532c; }
  .sidebar-nav a.sidebar-nav-assistant:not(.router-link-active):not(:hover) .sidebar-icon { color: #9b733b; }
  .menu-group:first-of-type { padding-top: 12px; border-top: 1px solid #e4edec; }
  .menu-children > div { margin-left: 21px; border-left: 1px solid #d9e8e6; padding-left: 10px; }
  .menu-children a { min-height: 38px; margin-top: 4px; font-size: 13px; }
  .topbar-title-line strong { font-size: 21px; }
  .beijing-date { font-size: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .sidebar-nav a, .menu-toggle, .menu-toggle span { transition: none; }
}
</style>

<style scoped>
.mobile-menu-button, .mobile-nav-backdrop { display: none; }
@media (max-width: 850px) {
  .mobile-nav-backdrop { display: block; position: fixed; inset: 0; z-index: 99; width: 100%; border: 0; background: rgba(12, 35, 39, .52); }
  .admin-sidebar { position: fixed; z-index: 100; inset: 0 auto 0 0; width: min(300px, 85vw); height: 100dvh; padding: 22px 16px; border-right: 1px solid #dce8e7; overflow: hidden; visibility: hidden; transform: translateX(-100%); transition: transform .2s ease, visibility .2s; }
  .admin-sidebar.is-mobile-open { visibility: visible; transform: translateX(0); }
  .sidebar-brand { padding: 4px 9px 20px; }
  .sidebar-nav { display: grid; align-content: start; justify-content: stretch; gap: 4px; min-height: 0; overflow: auto; }
  .sidebar-nav a, .menu-toggle { min-height: 46px; padding: 0 12px; gap: 12px; font-size: 14px; }
  .sidebar-icon { width: 21px; height: 21px; }
  .menu-group { white-space: normal; }
  .sidebar-account { margin-top: 12px; }
  .admin-topbar, .admin-topbar-dashboard { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 10px; }
  .mobile-menu-button { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 12px; border: 1px solid #d7e6e5; border-radius: 10px; color: #205b64; background: #f5faf9; font-size: 14px; font-weight: 600; }
  .mobile-menu-button span:first-child { font-size: 19px; line-height: 1; }
  .topbar-heading { flex: 1; min-width: 0; }
  .topbar-actions { width: auto; margin-left: auto; }
  .topbar-actions .button { min-height: 44px; font-size: 12px; }
}
@media (max-width: 560px) {
  .topbar-actions { width: 100%; }
  .topbar-actions .button { width: 100%; }
  .topbar-title-line { gap: 3px; }
}
@media (prefers-reduced-motion: reduce) { .admin-sidebar { transition: none; } }
</style>

<script setup lang="ts">
/** 后台全局新订单提醒，页面关闭或退出时释放轮询和音频。 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getOrderNotifications, type OrderNotification } from '../api/orderNotifications'

const POLL_MS = 3000
const MAX_POLL_MS = 30000
const MAX_PLAY_MS = 60000
const audio = new Audio('/assets/audio/new-order.mp3')
audio.loop = true
const pending = ref<OrderNotification[]>([])
const current = ref<OrderNotification | null>(null)
let prepared = false
const soundBlocked = ref(false)
const disconnected = ref(false)
const gap = ref(false)
const playing = ref(false)
let instanceId: string | undefined
let cursor: string | undefined
let pollTimer: ReturnType<typeof setTimeout> | undefined
let stopTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let failures = 0
let generation = 0
const label = computed(() => current.value?.type === 'STAY' ? '房间预订' : current.value?.type === 'MALL_OFFLINE' ? '商城线下订单' : '商城线上订单')

/** 轮询一次后才安排下一次，避免慢网络产生并行请求。 */
async function poll(): Promise<void> {
  try {
    const page = await getOrderNotifications(instanceId, cursor)
    if (disposed) return
    disconnected.value = false
    failures = 0
    if (page.gap) gap.value = true
    pending.value.push(...page.events)
    instanceId = page.instance_id
    cursor = page.next_after
    startNext()
    pollTimer = setTimeout(() => void poll(), page.has_more ? 0 : POLL_MS)
  } catch {
    if (disposed) return
    disconnected.value = true
    failures += 1
    pollTimer = setTimeout(() => void poll(), Math.min(MAX_POLL_MS, POLL_MS * 2 ** Math.min(failures, 4)))
  }
}

function startNext(): void {
  if (current.value || !pending.value.length) return
  current.value = pending.value.shift() ?? null
  if (current.value) void playCurrent()
}

/** 在用户交互后重试，播放被浏览器限制时保留可见提示。 */
async function playCurrent(): Promise<void> {
  if (!current.value || playing.value) return
  const attempt = ++generation
  // 新订单可能在静音准备期间到达，立即接管播放器并从头播报。
  if (audio.muted) {
    audio.pause()
    audio.currentTime = 0
    audio.muted = false
  }
  soundBlocked.value = false
  try {
    await audio.play()
    if (disposed || attempt !== generation || !current.value) return
    playing.value = true
    prepared = true
    stopTimer = setTimeout(acknowledge, MAX_PLAY_MS)
  } catch {
    if (attempt === generation && !disposed) soundBlocked.value = true
  }
}

/** 用户确认或达到一分钟时停止当前提醒，继续队列。 */
function acknowledge(): void {
  generation += 1
  audio.pause()
  audio.currentTime = 0
  if (stopTimer) clearTimeout(stopTimer)
  playing.value = false
  soundBlocked.value = false
  current.value = null
  startNext()
}

/** 借首次正常操作静音准备播放器，若已有受阻的来单则直接重试。 */
async function onInteraction(event: Event): Promise<void> {
  if (event instanceof KeyboardEvent && (event.repeat || event.isComposing)) return
  if (event.target instanceof Element && event.target.closest('.order-alert-actions')) return
  if (current.value) {
    if (soundBlocked.value) await playCurrent()
    return
  }
  if (prepared) return
  prepared = true
  const attempt = ++generation
  audio.muted = true
  try {
    await audio.play()
  } catch {
    if (attempt === generation) prepared = false
  } finally {
    if (attempt === generation) {
      audio.pause()
      audio.currentTime = 0
      audio.muted = false
    }
  }
}

onMounted(() => {
  document.addEventListener('click', onInteraction, true)
  document.addEventListener('keydown', onInteraction, true)
  void poll()
})
onUnmounted(() => {
  document.removeEventListener('click', onInteraction, true)
  document.removeEventListener('keydown', onInteraction, true)
  disposed = true
  generation += 1
  clearTimeout(pollTimer)
  clearTimeout(stopTimer)
  audio.pause()
  audio.src = ''
})
</script>

<template>
  <aside class="order-alert" aria-live="polite">
    <div v-if="current" class="order-alert-card" role="alert">
      <strong>微信小程序来订单了</strong>
      <span>{{ label }}<template v-if="pending.length">，还有 {{ pending.length }} 笔待提醒</template></span>
      <span v-if="soundBlocked">声音未能播放，点击页面可重试。</span>
      <div class="order-alert-actions">
        <button v-if="soundBlocked" type="button" @click="playCurrent">重试播放</button>
        <button type="button" @click="acknowledge">我知道了</button>
      </div>
    </div>
    <div v-if="gap" class="order-alert-status">通知连接曾中断，可能有遗漏，请查看订单列表。<button type="button" @click="gap = false">关闭</button></div>
    <div v-if="disconnected" class="order-alert-status">订单通知连接中断，正在重试。</div>
  </aside>
</template>

<style scoped>
/* 连接状态不遮挡表单弹窗；新订单提醒仍需置顶。 */
.order-alert { position: fixed; right: 24px; bottom: 24px; z-index: 19; display: grid; gap: 8px; max-width: min(360px, calc(100vw - 32px)); }
.order-alert:has(.order-alert-card) { z-index: 2000; }
.order-alert-card, .order-alert-status { display: grid; gap: 10px; padding: 16px; color: #292522; background: #fff; border: 1px solid #d8c3b4; border-radius: 10px; box-shadow: 0 6px 24px #0002; }
.order-alert-actions { display: flex; justify-content: flex-end; gap: 8px; }
.order-alert button { cursor: pointer; border: 1px solid #98501f; border-radius: 6px; padding: 7px 12px; color: #fff; background: #98501f; }
</style>

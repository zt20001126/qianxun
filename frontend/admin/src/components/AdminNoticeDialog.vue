<script setup lang="ts">
/** 管理后台统一提示弹窗：管理员确认后才关闭提示。 */
import { computed, nextTick, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    message: string
    financeTheme?: boolean
    kind?: 'error' | 'success' | 'info'
  }>(),
  { kind: 'error' },
)

const emit = defineEmits<{
  'update:message': [message: string]
}>()

const confirmButton = ref<HTMLButtonElement | null>(null)
const messageId = useId()
const heading = computed(() => {
  if (props.kind === 'success') return '操作成功'
  if (props.kind === 'info') return '提示'
  return '操作未完成'
})

async function focusConfirmButton(): Promise<void> {
  await nextTick()
  confirmButton.value?.focus()
}

function confirm(): void {
  emit('update:message', '')
}

watch(() => props.message, focusConfirmButton, { immediate: true })
</script>

<template>
  <Teleport to="body">
    <div v-if="message" class="admin-notice-backdrop" :class="{ 'finance-notice': financeTheme }">
      <section
        class="admin-notice-dialog"
        :class="`is-${kind}`"
        role="alertdialog"
        aria-modal="true"
        :aria-label="heading"
        :aria-describedby="messageId"
        @keydown.esc.prevent.stop
        @keydown.tab.prevent="focusConfirmButton"
      >
        <span class="admin-notice-icon" aria-hidden="true">{{ kind === 'success' ? '✓' : kind === 'info' ? 'i' : '!' }}</span>
        <h2>{{ heading }}</h2>
        <p :id="messageId">{{ message }}</p>
        <div class="admin-notice-actions">
          <button ref="confirmButton" class="button button-primary" type="button" @click="confirm">确认</button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.finance-notice { background: #102f36a1; backdrop-filter: blur(4px); }
.finance-notice .admin-notice-dialog { border: 0; padding: 30px 26px 24px; border-radius: 21px; box-shadow: 0 24px 80px #0b262d45; }
.finance-notice .admin-notice-icon { width: 50px; height: 50px; margin-bottom: 16px; }
.finance-notice h2 { color: #194f57; font-size: 19px; }
.finance-notice .is-error h2 { color: #973b2d; }
.finance-notice p { color: #465e62; font-size: 14px; }
.finance-notice button { min-width: 120px; border-radius: 10px; background: #256c76; }
</style>

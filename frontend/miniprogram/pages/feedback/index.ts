import { MAX_FEEDBACK_LENGTH, submitFeedback } from '../../services/feedback'
import { fadeWarmNativeNavigation } from '../../utils/navigation-fade'

Page({
  onPageScroll: fadeWarmNativeNavigation,

  data: {
    content: '',
    maxLength: MAX_FEEDBACK_LENGTH,
    hasContent: false,
    submitting: false,
    submitted: false,
    errorMessage: '',
  },

  onContentInput(event: WechatMiniprogram.TextareaInput) {
    const content = event.detail.value
    this.setData({ content, hasContent: Boolean(content.trim()), errorMessage: '' })
  },

  /** 提交期间防止连续点击，失败时保留反馈正文。 */
  async onSubmit() {
    if (this.data.submitting || this.data.submitted || !this.data.hasContent) return
    this.setData({ submitting: true, errorMessage: '' })
    try {
      await submitFeedback(this.data.content)
      this.setData({ submitted: true })
    } catch (error) {
      this.setData({ errorMessage: error instanceof Error ? error.message : '提交失败，请稍后重试' })
    } finally {
      this.setData({ submitting: false })
    }
  },

  /** 成功提示由用户确认后返回「我的」。 */
  onReturnToMy() {
    if (!this.data.submitted) return
    wx.switchTab({
      url: '/pages/my/index',
      fail: () => wx.showToast({ title: '页面未打开，请再试一次', icon: 'none' }),
    })
  },

  /** 拦截遮罩上的滑动，避免滚动下方表单。 */
  onSuccessTouchMove() {},
})

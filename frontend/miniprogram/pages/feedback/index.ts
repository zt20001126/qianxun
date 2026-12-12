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
      wx.showToast({ title: '反馈已提交', icon: 'success' })
      wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/my/index' }) })
    } catch (error) {
      this.setData({ errorMessage: error instanceof Error ? error.message : '提交失败，请稍后重试' })
    } finally {
      this.setData({ submitting: false })
    }
  },
})

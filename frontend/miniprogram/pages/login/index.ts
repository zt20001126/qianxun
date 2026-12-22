/** 芊浔民宿登录页：切换微信授权或手机号方式并保存登录令牌。 */
import { PAGE_PHOTOS } from '../../config'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { login, phoneLogin } from '../../services/auth'
import { getValidToken, saveSession } from '../../utils/session'
import { consumePendingInvitation } from '../../utils/invitation'
import { prepareShareCode } from '../../utils/share'
import { isValidMainlandPhone } from '../../utils/phone'
import { callBusinessPhone } from '../../utils/business-contact'

// 与微信授权接口现有绑定冲突提示保持一致。
const BINDING_CONFLICT_MESSAGE = '账号绑定信息存在冲突，请联系管理员处理'

interface LoginPageData {
  baijianlouHero: string
  loginCardWaterTown: string
  loading: boolean
  errorMessage: string
  bindingConflictVisible: boolean
  agreedTerms: boolean
  loginMode: 'wechat' | 'phone'
  phone: string
}

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    baijianlouHero: PAGE_PHOTOS.baijianlouHero,
    loginCardWaterTown: PAGE_PHOTOS.loginCardWaterTown,
    loading: false,
    errorMessage: '',
    bindingConflictVisible: false,
    agreedTerms: false,
    loginMode: 'wechat',
    phone: '',
  } as LoginPageData,

  onShow() {
    if (getValidToken()) {
      void consumePendingInvitation()
      this.returnAfterLogin()
    }
  },

  /** 登录后回到浏览页面，缺少上一页时返回首页。 */
  returnAfterLogin() {
    // 登录后返回原页面即可分享，预取不阻塞导航。
    void prepareShareCode()
    if (getCurrentPages().length > 1) wx.navigateBack({ delta: 1 })
    else wx.switchTab({ url: '/pages/home/index' })
  },

  onTermsToggle() {
    this.setData({ agreedTerms: !this.data.agreedTerms })
  },

  onLoginModeToggle() {
    this.setData({ loginMode: this.data.loginMode === 'wechat' ? 'phone' : 'wechat', errorMessage: '' })
  },

  onPhoneInput(event: WechatMiniprogram.Input) {
    const phone = event.detail.value.replace(/\D/g, '').slice(0, 11)
    this.setData({ phone, errorMessage: '' })
  },

  async onPhoneLoginTap() {
    if (!this.data.agreedTerms) {
      wx.showToast({ title: '请先勾选同意用户协议与隐私协议', icon: 'none' })
      return
    }
    if (!isValidMainlandPhone(this.data.phone)) {
      this.setData({ errorMessage: '请输入有效的 11 位中国大陆手机号' })
      return
    }

    this.setData({ loading: true, errorMessage: '' })
    try {
      const result = await phoneLogin(this.data.phone)
      saveSession(result)
      void consumePendingInvitation()
      this.returnAfterLogin()
    } catch (error) {
      this.setData({ errorMessage: error instanceof Error ? error.message : '登录失败，请稍后重试' })
    } finally {
      this.setData({ loading: false })
    }
  },

  onAgreementTap(event: WechatMiniprogram.TouchEvent) {
    const type = event.currentTarget.dataset.type === 'privacy' ? 'privacy' : 'user'
    wx.navigateTo({ url: `/pages/agreement/index?type=${type}` })
  },

  /** 关闭冲突提示，返回当前登录页。 */
  closeBindingConflict() {
    this.setData({ bindingConflictVisible: false })
  },

  /** 使用商家统一联系电话发起拨号。 */
  contactBusiness() {
    callBusinessPhone()
  },

  /** 弹窗打开时阻止背景滚动。 */
  onBindingConflictTouchMove() {},

  async onPhoneAuthorized(event: { detail: { code?: string; errMsg?: string; errno?: number } }) {
    if (!this.data.agreedTerms) {
      wx.showToast({ title: '请先勾选同意用户协议与隐私协议', icon: 'none' })
      return
    }

    const phoneCode = event.detail.code
    if (!phoneCode) {
      // 顾客只需看到可执行的恢复提示，避免展示平台内部错误信息。
      this.setData({ errorMessage: '手机号授权未完成，请重试或联系民宿。' })
      return
    }

    this.setData({ loading: true, errorMessage: '' })
    try {
      const loginCode = await new Promise<string>((resolve, reject) => wx.login({
        success: (result) => result.code ? resolve(result.code) : reject(new Error('获取微信登录凭证失败')),
        fail: () => reject(new Error('获取微信登录凭证失败，请重试')),
      }))
      const result = await login(loginCode, phoneCode)
      saveSession(result)
      void consumePendingInvitation()
      this.returnAfterLogin()
    } catch (error) {
      const message = error instanceof Error ? error.message : '登录失败，请稍后重试'
      if (message === BINDING_CONFLICT_MESSAGE) {
        this.setData({ bindingConflictVisible: true })
      } else {
        this.setData({ errorMessage: message })
      }
    } finally {
      this.setData({ loading: false })
    }
  },
})

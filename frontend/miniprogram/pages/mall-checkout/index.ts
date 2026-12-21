/** 商城购买表单；商品价格和积分抵扣以后端试算及支付快照为准。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { getMallProduct, getMallShipping, previewMall, prepayMall, mockPayMall, createMallWechatPrepay, getMallPaymentStatus, closeMallPayment,
  type MallProduct, type MallPreview, type MallPrepay } from '../../services/mall'

Page({
  onPageScroll: fadeNativeNavigation,

  data: { product: null as MallProduct | null, preview: null as MallPreview | null, pending: null as MallPrepay | null,
    quantity: 1, recipientName: '', recipientPhone: '', address: '', usePoints: true,
    loading: true, previewLoading: false, submitting: false, error: '', countdown: '--:--', expired: false },
  timerId: 0,
  hasUnloaded: false,
  paymentSucceeded: false,
  onUnload() {
    this.hasUnloaded = true
    if (this.timerId) clearInterval(this.timerId)
    // 仅页面出栈时关单，微信收银台暂时遮挡页面不触发关单。
    if (this.data.pending && !this.paymentSucceeded) this.closePending(this.data.pending.payment_no)
  },
  /** 关单结果不明时交给服务端超时任务继续对账。 */
  closePending(paymentNo: string) {
    void closeMallPayment(paymentNo).catch(() => {})
  },
  /** 根据服务端支付截止时间展示剩余时间，交易状态仍以服务端查询为准。 */
  updateCountdown() {
    const pending = this.data.pending
    if (!pending) return
    const expiresAt = Date.parse(pending.expires_at)
    if (!Number.isFinite(expiresAt)) {
      this.setData({ countdown: '--:--' })
      return
    }
    const seconds = Math.ceil(Math.max(0, expiresAt - Date.now()) / 1000)
    this.setData({ countdown: `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
      expired: seconds === 0 })
    if (seconds === 0 && this.timerId) {
      clearInterval(this.timerId)
      this.timerId = 0
    }
  },
  async onLoad(options: Record<string, string | undefined>) {
    const id = Number(options.id)
    if (!Number.isInteger(id) || id <= 0) { this.setData({ loading: false, error: '商品信息无效' }); return }
    try {
      const product = await getMallProduct(id)
      this.setData({ product })
      // 默认勾选积分抵扣，具体可用额度及金额始终以后端试算为准。
      const preview = await this.updatePreview()
      if ((preview?.fulfillment_type ?? product.fulfillment_type) !== 'OFFLINE') {
        const shipping = await getMallShipping()
        this.setData({ recipientName: shipping.recipient_name || '', recipientPhone: shipping.recipient_phone || '',
          address: shipping.shipping_address || '' })
      }
    } catch (error) { this.setData({ error: error instanceof Error ? error.message : '商品加载失败' }) }
    finally { this.setData({ loading: false }) }
  },
  async updatePreview(): Promise<MallPreview | null> {
    if (!this.data.product || this.data.previewLoading) return null
    this.setData({ previewLoading: true, error: '' })
    try {
      const base = await previewMall(this.data.product.id, this.data.quantity, 0)
      const preview = this.data.usePoints && base.max_points_usable > 0
        ? await previewMall(this.data.product.id, this.data.quantity, base.max_points_usable) : base
      this.setData({ preview })
      return preview
    } catch (error) {
      this.setData({ preview: null, error: error instanceof Error ? error.message : '金额试算失败' })
      return null
    }
    finally { this.setData({ previewLoading: false }) }
  },
  onQuantity(event: WechatMiniprogram.TouchEvent) {
    if (this.data.previewLoading || this.data.pending) return
    const quantity = Math.max(1, Math.min(100000, this.data.quantity + Number(event.currentTarget.dataset.delta)))
    this.setData({ quantity }, () => { void this.updatePreview() })
  },
  onPointsToggle() {
    if (this.data.previewLoading || this.data.pending || !this.data.preview || this.data.preview.max_points_usable <= 0) return
    this.setData({ usePoints: !this.data.usePoints }, () => { void this.updatePreview() })
  },
  onName(event: WechatMiniprogram.Input) { this.setData({ recipientName: event.detail.value }) },
  onPhone(event: WechatMiniprogram.Input) { this.setData({ recipientPhone: event.detail.value }) },
  onAddress(event: WechatMiniprogram.Input) { this.setData({ address: event.detail.value }) },
  async onCheckPayment() {
    const pending = this.data.pending
    if (!pending || this.data.submitting) return
    this.setData({ submitting: true, error: '' })
    try {
      const state = await getMallPaymentStatus(pending.payment_no)
      if (this.hasUnloaded) return
      if (state.status === 'SUCCESS' && state.order_id && state.order_no) {
        this.goToSuccess(pending.payment_no, state.order_id, state.order_no)
        return
      }
      if (state.status === 'CLOSED' || state.status === 'FAILED') {
        if (this.timerId) clearInterval(this.timerId)
        this.timerId = 0
        wx.setNavigationBarTitle({ title: '确认订单' })
        this.setData({ pending: null, expired: false, error: '该交易已关闭，请重新提交订单。' })
        return
      }
      this.setData({ error: '交易仍在处理中，请稍后再次查询。' })
    } catch (error) { this.setData({ error: error instanceof Error ? error.message : '查询支付状态失败' }) }
    finally { this.setData({ submitting: false }) }
  },
  async onSubmit() {
    if (this.data.submitting || this.data.previewLoading || !this.data.product || !this.data.preview) return
    const offline = (this.data.preview.fulfillment_type ?? this.data.product.fulfillment_type) === 'OFFLINE'
    if (!this.data.pending && !offline && (!this.data.recipientName.trim() || !/^1[3-9]\d{9}$/.test(this.data.recipientPhone) || !this.data.address.trim())) {
      wx.showToast({ title: '请填写完整收货信息', icon: 'none' }); return
    }
    this.setData({ submitting: true, error: '' })
    try {
      const payment = this.data.pending || await prepayMall({ product_id: this.data.product.id,
        quantity: this.data.quantity, points_used: this.data.preview.points_used,
        ...(offline ? {} : { recipient_name: this.data.recipientName.trim(), recipient_phone: this.data.recipientPhone,
          shipping_address: this.data.address.trim() }) })
      // 页面退出时预支付仍在途，拿到交易号后补发关单。
      if (this.hasUnloaded) { this.closePending(payment.payment_no); return }
      // 预支付重新核价后，用服务端锁定的金额更新页面，避免用户按过期试算确认支付。
      this.setData({ pending: payment, preview: { ...this.data.preview, total_amount: payment.total_amount,
        points_used: payment.points_used, discount_amount: payment.discount_amount, amount: payment.amount } })
      if (!this.timerId) {
        wx.setNavigationBarTitle({ title: payment.payment_method === 'WECHAT' ? '微信支付' : '模拟支付' })
        wx.pageScrollTo({ scrollTop: 0, duration: 0 })
        this.updateCountdown()
        if (!this.data.expired) this.timerId = setInterval(() => this.updateCountdown(), 1000) as unknown as number
      }
      if (this.data.expired || payment.payment_method === 'WECHAT') return
      const confirmed = await new Promise<boolean>((resolve) => wx.showModal({ title: '确认模拟支付',
        content: `商品金额 ¥${payment.total_amount}，积分抵扣 ¥${payment.discount_amount}，应付 ¥${payment.amount}。`,
        confirmText: '确认支付', success: (result) => resolve(result.confirm), fail: () => resolve(false) }))
      if (!confirmed || this.hasUnloaded) return
      if (payment.payment_method !== 'MOCK') throw new Error('该支付方式暂不可用')
      const result = await mockPayMall(payment.payment_no)
      if (this.hasUnloaded) return
      if (result.status !== 'SUCCESS' || !result.order_id || !result.order_no) {
        throw new Error('支付结果正在确认中，请点击查询支付状态')
      }
      this.goToSuccess(payment.payment_no, result.order_id, result.order_no)
    } catch (error) { this.setData({ error: error instanceof Error ? error.message : '支付失败，请稍后重试' }) }
    finally { this.setData({ submitting: false }) }
  },
  async onPhoneAuthorized(event: { detail: { code?: string } }) {
    const pending = this.data.pending
    if (!pending || pending.payment_method !== 'WECHAT' || this.data.submitting || this.data.expired) return
    if (!event.detail.code) { wx.showToast({ title: '请先授权手机号', icon: 'none' }); return }
    this.setData({ submitting: true, error: '' })
    try {
      const loginCode = await new Promise<string>((resolve, reject) => wx.login({
        success: (result) => result.code ? resolve(result.code) : reject(new Error('获取微信登录凭证失败')),
        fail: () => reject(new Error('获取微信登录凭证失败')),
      }))
      if (this.hasUnloaded) return
      const payment = await createMallWechatPrepay(pending.payment_no, loginCode, event.detail.code)
      if (this.hasUnloaded) { this.closePending(pending.payment_no); return }
      await new Promise<void>((resolve, reject) => wx.requestPayment({ timeStamp: payment.time_stamp,
        nonceStr: payment.nonce_str, package: payment.package, signType: payment.sign_type as 'RSA',
        paySign: payment.pay_sign, success: () => resolve(),
        fail: (error) => reject(new Error(error.errMsg?.includes('cancel') ? '已取消支付' : '微信支付未完成')) }))
      if (this.hasUnloaded) return
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const state = await getMallPaymentStatus(pending.payment_no)
        if (this.hasUnloaded) return
        if (state.status === 'SUCCESS' && state.order_id && state.order_no) {
          this.goToSuccess(pending.payment_no, state.order_id, state.order_no)
          return
        }
        if (state.status === 'FAILED' || state.status === 'CLOSED') break
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
      this.setData({ error: '支付结果仍在确认中，请稍后查询订单。' })
    } catch (error) {
      if (this.hasUnloaded) return
      // 客户端取消或网络错误也可能与服务端通知交错；先查询状态，避免误报已付款订单。
      try {
        const state = await getMallPaymentStatus(pending.payment_no)
        if (state.status === 'SUCCESS' && state.order_id && state.order_no) {
          this.goToSuccess(pending.payment_no, state.order_id, state.order_no)
          return
        }
      } catch { /* 保留原错误，用户可稍后查询订单。 */ }
      this.setData({ error: error instanceof Error ? error.message : '微信支付未完成，请稍后查询订单' })
    }
    finally { this.setData({ submitting: false }) }
  },
  goToSuccess(paymentNo: string, orderId: number, orderNo: string) {
    this.paymentSucceeded = true
    wx.redirectTo({
      url: '/pages/payment-success/index?source=mall&payment_no=' + encodeURIComponent(paymentNo)
        + '&order_id=' + orderId + '&order_no=' + encodeURIComponent(orderNo),
    })
  },
})

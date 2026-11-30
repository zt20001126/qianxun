const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../pages/payment/index.ts'), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

function loadPaymentPage(booking, wx = {}) {
  let definition
  vm.runInNewContext(outputText, {
    exports: {},
    Page: value => { definition = value },
    require: name => name.endsWith('/booking') ? booking : { fadeWarmNativeNavigation() {} },
    wx,
  })
  return {
    ...definition,
    data: { ...definition.data, paymentNo: 'stay-payment' },
    setData(patch) { Object.assign(this.data, patch) },
  }
}

test('离开模拟或微信待支付页面时自动请求关单', () => {
  for (const paymentMethod of ['MOCK', 'WECHAT']) {
    const closed = []
    const page = loadPaymentPage({
      async closeStayPayment(paymentNo) { closed.push(paymentNo) },
    })
    Object.assign(page.data, { paymentMethod, status: 'PENDING' })

    page.onUnload()

    assert.deepEqual(closed, ['stay-payment'])
  }
})

test('支付成功后跳转时不会发送关单请求', () => {
  const closed = []
  const page = loadPaymentPage({
    async closeStayPayment(paymentNo) { closed.push(paymentNo) },
  }, {
    redirectTo() { page.onUnload() },
  })
  page.data.status = 'PENDING'

  page.goToSuccess(1, 'QX1', '159.20')

  assert.equal(page.data.status, 'SUCCESS')
  assert.deepEqual(closed, [])
})

test('微信预下单期间退出时请求关单，返回预支付参数后也不会调起收银台', async () => {
  let finishPrepay
  const closed = []
  let cashierOpened = false
  const page = loadPaymentPage({
    createWechatPrepay() { return new Promise(resolve => { finishPrepay = resolve }) },
    async closeStayPayment(paymentNo) {
      closed.push(paymentNo)
      throw new Error('offline')
    },
  }, {
    login({ success }) { success({ code: 'login' }) },
    requestPayment() { cashierOpened = true },
  })
  page.data.paymentMethod = 'WECHAT'

  const payment = page.onPhoneAuthorized({ detail: { code: 'phone' } })
  await Promise.resolve()
  page.onUnload()
  finishPrepay({})
  await payment

  assert.deepEqual(closed, ['stay-payment'])
  assert.equal(cashierOpened, false)
})

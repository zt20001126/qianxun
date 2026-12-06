const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../pages/mall-checkout/index.ts'), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

function loadPage(mall = {}) {
  let definition
  vm.runInNewContext(outputText, {
    exports: {}, Page: value => { definition = value },
    require: name => name.endsWith('/mall') ? mall : { fadeNativeNavigation() {} },
    wx: { setNavigationBarTitle() {} }, clearInterval,
  })
  return { ...definition, data: { ...definition.data }, setData(patch) { Object.assign(this.data, patch) } }
}

test('倒计时到期只提示查询，服务端关闭后才能重新提交', async () => {
  const page = loadPage({ async getMallPaymentStatus() { return { status: 'CLOSED' } } })
  page.data.pending = { payment_no: 'mall-1', expires_at: '2020-01-01T00:00:00+08:00' }
  page.updateCountdown()
  assert.equal(page.data.countdown, '00:00')
  assert.equal(page.data.expired, true)
  assert.equal(page.data.pending.payment_no, 'mall-1')
  await page.onCheckPayment()
  assert.equal(page.data.pending, null)
  assert.match(page.data.error, /重新提交/)
})

test('到期后查询到支付成功仍进入订单成功页', async () => {
  const page = loadPage({ async getMallPaymentStatus() { return { status: 'SUCCESS', order_id: 7, order_no: 'M7' } } })
  page.data.pending = { payment_no: 'mall-1', expires_at: '2020-01-01T00:00:00+08:00' }
  page.updateCountdown()
  let result
  page.goToSuccess = (...args) => { result = args }
  await page.onCheckPayment()
  assert.deepEqual(result, ['mall-1', 7, 'M7'])
})

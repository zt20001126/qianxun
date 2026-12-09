const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const stay = { room_id: '1', check_in: '2026-12-01', check_out: '2026-12-02' }
const quote = { room_amount: '100.00', discount_amount: '0.00', pay_amount: '100.00',
  max_points_usable: 0, available_points: 0, points_used: 0, points_per_yuan: 30 }

function pageWith(services, wx = {}) {
  const source = fs.readFileSync(path.join(__dirname, '../pages/booking/index.ts'), 'utf8')
  let page
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS } }).outputText, {
    exports: {}, Page: value => { page = value },
    wx: { setNavigationBarTitle() {}, showToast() {}, redirectTo() {}, ...wx },
    require: () => ({
      getBookingDateWindow: () => ({ today: stay.check_in, lastCheckInDate: '2027-01-01', lastSelectableDate: '2027-01-02' }),
      daysBetween: () => 1, getRoomDetail: async () => ({ capacity: 2 }),
      isValidMainlandPhone: value => value === '13800000000', ...services,
    }),
  })
  page.setData = (patch, callback) => { Object.assign(page.data, patch); callback?.() }
  return page
}

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

test('预订人姓名为空时保留字段错误并定位，输入姓名后清除', async () => {
  const scroll = []
  const page = pageWith({ previewPoints: async () => quote, checkRoomAvailability: async () => ({ available: true }) },
    { pageScrollTo: ({ selector }) => scroll.push(selector) })
  await page.onLoad(stay)
  await page.onPayTap()
  assert.equal(page.data.guestNameError, '请填写预订人姓名')
  assert.equal(page.data.guestNameFocus, true)
  assert.deepEqual(scroll, ['#booking-guest-name'])
  page.onGuestNameInput({ detail: { value: '旅客' } })
  assert.equal(page.data.guestNameError, '')
})

test('表单先显示；试算与房态并行，校验完成后提交，手机号错误定位到输入框', async () => {
  const fee = deferred()
  const inventory = deferred()
  const requests = []
  const scroll = []
  const payments = []
  const page = pageWith({
    previewPoints() { requests.push('fee'); return fee.promise },
    checkRoomAvailability() { requests.push('inventory'); return inventory.promise },
    createPrepay: async data => { payments.push(data); return {} },
  }, { pageScrollTo: ({ selector }) => scroll.push(selector) })
  const loading = page.onLoad(stay)
  await new Promise(setImmediate)
  assert.equal(page.data.loading, false)
  assert.deepEqual(requests.sort(), ['fee', 'inventory'])
  page.onGuestNameInput({ detail: { value: '测试' } })
  page.onPhoneInput({ detail: { value: '123' } })
  page.onPhoneBlur()
  assert.ok(page.data.phoneError)
  fee.resolve(quote)
  await new Promise(setImmediate)
  await page.onPayTap()
  assert.deepEqual(scroll, [])
  assert.equal(requests.length, 2)
  inventory.resolve({ available: true })
  await loading
  await page.onPayTap()
  assert.deepEqual(scroll, ['#booking-phone'])
  assert.equal(page.data.phoneFocus, true)
  page.onPhoneInput({ detail: { value: '13800000000' } })
  assert.equal(page.data.phoneError, '')
  await Promise.all([page.onPayTap(), page.onPayTap()])
  assert.equal(payments.length, 1)
  assert.equal(payments[0].guest_name, '测试')
})

test('换日期丢弃旧响应，抵扣试算失败或不可订时禁止提交，重试保留表单', async () => {
  const old = deferred()
  const discount = deferred()
  let available = false
  let fees = 0
  let checks = 0
  const page = pageWith({
    checkRoomAvailability() { checks++; return checks === 1 ? old.promise : { available } },
    previewPoints({ points_used }) {
      if (++fees === 1) return old.promise
      if (points_used) return discount.promise.then(() => { throw new Error('试算失败') })
      return { ...quote, max_points_usable: fees === 2 ? 20 : 0 }
    },
  })
  const first = page.onLoad(stay)
  await new Promise(setImmediate)
  page.onRemarkInput({ detail: { value: '晚到' } })
  const changed = page.onCalendarConfirm({ detail: { checkIn: stay.check_out, checkOut: '2026-12-03' } })
  await new Promise(setImmediate)
  assert.equal(page.data.previewLoading, true)
  discount.resolve()
  await changed
  old.resolve({ available: true, ...quote })
  await first
  assert.equal(page.data.preview, null)
  assert.equal(page.data.availability.available, false)
  await page.refreshStayQuote()
  await page.onPayTap()
  assert.equal(checks, 3)
  available = true
  await page.refreshStayQuote()
  assert.equal(page.data.preview.pay_amount, '100.00')
  assert.equal(page.data.availability.available, true)
  assert.equal(page.data.remark, '晚到')
})

test('仅确认新日期时高亮行程，取消和重复确认保持原样，连续改期可再次触发', async () => {
  const page = pageWith({ previewPoints: async () => quote, checkRoomAvailability: async () => ({ available: true }) })
  await page.onLoad(stay)
  assert.equal(page.data.stayHighlighted, false)
  page.onCalendarOpen()
  page.onCalendarClose()
  assert.equal(page.data.stayHighlighted, false)
  for (const [end, changed] of [['2026-12-02', false], ['2026-12-03', true], ['2026-12-04', true]]) {
    page.onCalendarOpen()
    assert.equal(page.data.stayHighlighted, false)
    await page.onCalendarConfirm({ detail: { checkIn: stay.check_in, checkOut: end } })
    assert.equal(page.data.calendarVisible, false)
    assert.equal(page.data.stayHighlighted, changed)
  }
})

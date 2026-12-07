const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function loadPage(name, token) {
  let page
  const navigation = []
  const modules = {
    '../../utils/session': { getValidToken: () => token },
    '../../services/rooms': { checkRoomAvailability: async () => ({ available: true }) },
    '../../config': { PAGE_PHOTOS: {} },
  }
  const source = fs.readFileSync(path.join(__dirname, '../pages', name, 'index.ts'), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const wx = {
    navigateTo: options => navigation.push(options.url),
    switchTab: options => { navigation.push(options.url); options.success?.() },
  }
  vm.runInNewContext(code, { exports: {}, require: id => modules[id] || {}, Page: value => { page = value }, wx })
  const instance = { ...page, data: structuredClone(page.data), setData(patch) { Object.assign(this.data, patch) } }
  return { instance, navigation }
}

test('启动页面为首页', () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'))
  assert.equal(config.pages[0], 'pages/home/index')
})

test('商品列表和详情匿名请求，个人订单仍需登录', async () => {
  const requests = []
  const source = fs.readFileSync(path.join(__dirname, '../services/mall.ts'), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, require: () => ({ request: options => { requests.push(options); return Promise.resolve({}) } }) })
  await exports.listMallProducts(1)
  await exports.getMallProduct(5)
  await exports.listMallOrders(1)
  assert.equal(requests[0].withAuth, false)
  assert.equal(requests[1].withAuth, false)
  assert.equal(requests[2].withAuth, undefined)
})

test('游客进入会员或我的时可从登录返回首页', () => {
  for (const name of ['member-center', 'my']) {
    const { instance, navigation } = loadPage(name, '')
    instance.onShow()
    assert.deepEqual(navigation, ['/pages/home/index', '/pages/login/index'])
  }
})

test('游客购买或预订时跳转登录，已登录时继续原流程', async () => {
  for (const token of ['', 'token']) {
    const mall = loadPage('mall-detail', token)
    mall.instance.productId = 12
    mall.instance.data.product = { id: 12 }
    mall.instance.onBuyTap()
    assert.equal(mall.navigation[0], token ? '/pages/mall-checkout/index?id=12' : '/pages/login/index')

    const room = loadPage('room-detail', token)
    Object.assign(room.instance.data, { room: { id: 1 }, checkIn: '2026-12-10', checkOut: '2026-12-11' })
    room.instance.roomId = 1
    await room.instance.onBookTap()
    assert.equal(room.navigation[0], token
      ? '/pages/booking/index?room_id=1&check_in=2026-12-10&check_out=2026-12-11'
      : '/pages/login/index')
  }
})

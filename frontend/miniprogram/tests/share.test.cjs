const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

// 执行实际页面定义和分享模块，仅替换微信环境及业务请求。
function load(file, modules = {}, globals = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file + '.ts'), 'utf8')
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const exports = {}
  vm.runInNewContext(js, { exports, require: id => modules[id] || {}, ...globals }, { filename: file })
  return exports
}

const config = load('config')
const own = 'ABCDEF1234567890abcd_-'
const incoming = '0123456789abcdefghijkl'
const detail = 'pages/room-detail/index'

// 保留实际启动、会话、请求和绑定逻辑，仅模拟微信存储与网络响应。
function environment() {
  const storage = new Map(), calls = [], redirects = []
  let app
  const wx = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    reLaunch: value => redirects.push(value),
    request: value => calls.push(value),
  }
  const globals = { wx, getApp: () => app, App: value => { app = value } }
  const session = load('utils/session', {}, globals)
  const request = load('services/request', { '../config': config, '../utils/session': session }, globals)
  const service = load('services/invitation', { './request': request })
  const invitation = load('utils/invitation', { '../config': config, './session': session }, globals)
  const sharing = load('utils/share', {
    '../config': config, './session': session, '../services/invitation': service, './invitation': invitation,
  })
  load('app', { './utils/share': sharing }, globals)
  // 从原落地页进入手机号登录，登录后应返回浏览位置。
  async function phoneLogin() {
    let page
    load('pages/login/index', {
      '../../config': config, '../../utils/session': session, '../../utils/share': sharing,
      '../../utils/invitation': invitation, '../../utils/phone': { isValidMainlandPhone: () => true },
      '../../services/auth': { phoneLogin: async () => ({ token: 'recipient', expires_in: 3600, member: {} }) },
    }, {
      Page: value => { page = value }, getCurrentPages: () => [{}, {}],
      wx: { navigateBack: () => redirects.push('back') },
    })
    page.setData = patch => Object.assign(page.data, patch)
    page.setData({ agreedTerms: true, phone: '13800000000' })
    await page.onPhoneLoginTap()
    assert.equal(page.data.errorMessage, '')
  }
  return {
    storage, calls, redirects, invitation, sharing, session, phoneLogin,
    login: token => session.saveSession({ token, expires_in: 3600, member: {} }),
    enter: (path, query, scene = 1007) => app.onShow({ path, query, scene }),
    page: route => openPage(route, wx, sharing),
  }
}

function respondCode(call, value = own) {
  assert.match(call.url, /\/invitations\/share-code$/)
  call.success({ statusCode: 200, data: { code: 200, data: { invite_code: value } } })
}

test('会员十页两种分享均使用本人标识，房间编号保留，游客接收不强制登录', async () => {
  const sender = environment(), guest = environment()
  sender.login('sender')
  sender.enter(routes[0], {})
  const pending = sender.sharing.prepareShareCode()
  respondCode(sender.calls[0])
  await pending
  for (const route of [...routes, detail]) {
    const page = sender.page(route)
    page.options = { invite_code: incoming, check_in: '2026-12-22' }
    page.roomId = 3
    const query = (route === detail ? 'id=3&' : '') + 'invite_code=' + own
    assert.equal(page.onShareAppMessage().path, '/' + route + '?' + query)
    assert.equal(page.onShareTimeline().query, query)
    for (const scene of [1007, 1155]) {
      guest.invitation.clearPendingInvitation()
      guest.enter(route, Object.fromEntries(new URLSearchParams(query)), scene)
      assert.equal(guest.storage.get('qx_pending_invitation'), own)
      const forwarded = guest.page(route)
      forwarded.roomId = 3
      assert.doesNotMatch(forwarded.onShareAppMessage().path, /invite_code/)
      assert.doesNotMatch(forwarded.onShareTimeline().query, /invite_code/)
    }
  }
  assert.equal(sender.calls.length, 1)
  assert.equal(guest.calls.length + guest.redirects.length, 0)
})

test('预览、非公开页面与无效标识不写入，进入正式小程序后只提交最近有效邀请', async () => {
  const env = environment()
  env.enter(detail, { invite_code: incoming }, 1154)
  env.enter('pages/invitation/index', { invite_code: incoming })
  env.enter(detail, { invite_code: 'bad' })
  assert.equal(env.storage.has('qx_pending_invitation'), false)
  env.enter(detail, { invite_code: own }, 1155)
  env.enter(routes[2], { invite_code: incoming }, 1008)
  await env.phoneLogin()
  assert.deepEqual(env.redirects, ['back'])
  assert.equal(env.calls.length, 2)
  assert.match(env.calls[0].url, /\/invitations\/bind$/)
  assert.equal(env.calls[0].header.Authorization, 'Bearer recipient')
  assert.equal(env.calls[0].data.invite_code, incoming)
  env.calls[0].success({ statusCode: 200 })
  respondCode(env.calls[1])
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(env.storage.has('qx_pending_invitation'), false)
  assert.equal(env.page(routes[2]).onShareTimeline().query, 'invite_code=' + own)
})

test('已登录进入立即绑定，预取和快速分享共用请求，换号及退出不串用标识', async () => {
  const env = environment()
  env.login('first')
  env.enter(detail, { id: '3', invite_code: incoming })
  assert.equal(env.calls[0].data.invite_code, incoming)
  env.calls[0].success({ statusCode: 200 })
  const page = env.page(detail)
  page.roomId = 3
  const old = page.onShareAppMessage()
  assert.equal(old.path, '/' + detail + '?id=3')
  env.login('second')
  const card = page.onShareAppMessage(), timeline = page.onShareTimeline()
  assert.equal(env.calls.length, 3)
  respondCode(env.calls[2])
  respondCode(env.calls[1], incoming)
  assert.equal((await old.promise).path, old.path)
  assert.equal((await card.promise).path, '/' + detail + '?id=3&invite_code=' + own)
  assert.equal((await timeline.promise).query, 'id=3&invite_code=' + own)
  env.session.clearSession()
  assert.equal(page.onShareTimeline().query, 'id=3')
  assert.equal(env.redirects.length, 0)
})

test('请求失败、无效响应和过期会话退回普通分享，不触发登录跳转', async () => {
  const env = environment()
  env.login('sender')
  const page = env.page(routes[0])
  const first = page.onShareAppMessage()
  env.calls[0].fail()
  assert.equal((await first.promise).path, '/pages/home/index')
  const second = page.onShareTimeline()
  respondCode(env.calls[1], 'invalid')
  assert.equal((await second.promise).query, '')
  const last = page.onShareTimeline()
  env.calls[2].success({ statusCode: 401 })
  assert.equal((await last.promise).query, '')
  assert.equal(page.onShareTimeline().query, '')
  assert.equal(env.redirects.length, 0)
})

const share = load('utils/share', { '../config': config, './session': { getValidToken: () => '' } })

function openPage(route, wx = {}, sharing = share) {
  let page
  load(route, {
    '../../utils/arrival-locations': load('utils/arrival-locations', { '../config': config }),
    './tour-landmarks': { tourLandmarks: [] },
    './tour-routes': { tourRoutes: [] },
    '../../config': config,
    '../../utils/share': sharing,
    './guide-data': { GUIDE_ITEMS: [], GUIDE_CATEGORIES: [] },
  }, { wx, Page: definition => { page = definition } })
  page.setData = patch => Object.assign(page.data, patch)
  return page
}

const routes = [
  'pages/home/index', 'pages/rooms/index', 'pages/inn-intro/index', 'pages/around-guide/index',
  'pages/nanxun-intro/index', 'packages/traffic-guide-2/index', 'packages/traffic-guide-2/inn',
  'packages/boat-guide/index', 'packages/parking-guide/index',
]

test('公开页面的好友卡片直达原页面，朋友圈不转发入口参数', () => {
  for (const route of routes) {
    const page = openPage(route)
    page.options = { code: 'private', check_in: '2026-12-22' }
    const card = page.onShareAppMessage()
    const timeline = page.onShareTimeline()
    assert.equal(card.path, '/' + route)
    assert.equal(timeline.query, '')
    assert.equal(timeline.title, card.title)
    assert.match(card.title, /芊浔民宿/)
    assert.match(card.imageUrl, /^https:/)
    assert.match(timeline.imageUrl, /^https:/)
    if (route === 'pages/home/index') {
      assert.match(card.imageUrl, /crop\/750x600$/)
      assert.match(timeline.imageUrl, /crop\/600x600$/)
    }
  }
})

test('游客房间分享只带编号，详情加载后使用房名和首图，缺图时使用客房封面', () => {
  const page = openPage('pages/room-detail/index')
  page.roomId = 3
  page.data.checkIn = '2026-12-22'
  assert.equal(page.onShareAppMessage().path, '/pages/room-detail/index?id=3')
  page.data.room = { id: 3, name: '水岸', images: ['first.jpg', 'second.jpg'] }
  const card = page.onShareAppMessage()
  const timeline = page.onShareTimeline()
  assert.equal(card.path, '/pages/room-detail/index?id=3')
  assert.equal(timeline.query, 'id=3')
  assert.equal(timeline.path, undefined)
  assert.match(card.title, /水岸/)
  assert.equal(timeline.title, card.title)
  assert.equal(card.imageUrl, 'first.jpg')
  assert.equal(timeline.imageUrl, 'first.jpg')
  page.data.room.images = []
  assert.equal(page.onShareTimeline().imageUrl, config.PAGE_PHOTOS.roomsDecoration)
})

test('房间编号无效时关闭分享菜单', async () => {
  let hidden
  const page = openPage('pages/room-detail/index', { hideShareMenu: options => { hidden = options.menus } })
  await page.onLoad({ id: '0' })
  assert.deepEqual([...hidden], ['shareAppMessage', 'shareTimeline'])
})

test('个人资料和交易页不注册分享', () => {
  for (const name of ['my', 'personal-info', 'member-center', 'booking', 'payment', 'orders', 'order-detail']) {
    const source = fs.readFileSync(path.join(__dirname, '../pages', name, 'index.ts'), 'utf8')
    assert.doesNotMatch(source, /utils\/share|onShareAppMessage|onShareTimeline/, name)
  }
})

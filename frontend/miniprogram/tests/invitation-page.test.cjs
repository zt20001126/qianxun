const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const code = 'ABCDEF1234567890abcd_-'

// 用真实邀请码处理模块串起分享、单页预览、登录和绑定，隔离微信环境和网络。
function setup(scene = 1001, depth = 1) {
  let page
  let token = ''
  const calls = [], menus = [], navigation = [], storage = new Map()
  const wx = {
    getEnterOptionsSync: () => ({ scene, path: 'pages/invitation/index', query: { code } }),
    hideShareMenu: options => menus.push(['hide', ...options.menus]),
    showShareMenu: options => menus.push(['show', ...options.menus]),
    switchTab: options => navigation.push(options.url),
    reLaunch: options => navigation.push(options.url),
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    request: options => calls.push(options),
  }
  function load(file, dependencies) {
    const source = fs.readFileSync(path.join(__dirname, '..', file + '.ts'), 'utf8')
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
    const exports = {}
    vm.runInNewContext(js, {
      exports, wx, Page: value => { page = value }, getCurrentPages: () => Array(depth),
      require: name => dependencies[name] || {},
    })
    return exports
  }
  const config = load('config')
  const session = { getValidToken: () => token }
  const invitation = load('utils/invitation', { '../config': config, './session': session })
  const records = [
    { masked_phone: '138****0001', bound_at: '2026-11-25T12:00:00+08:00', has_completed_order: false },
    { masked_phone: '138****0002', bound_at: '2026-11-25T12:00:00+08:00', has_completed_order: true },
  ]
  const service = {
    getInvitationCode: async () => ({ invite_code: code }),
    getInvitations: async () => ({ list: records, total: 2 }),
  }
  function open(name = 'invitation') {
    load('pages/' + name + '/index', {
      '../../config': config, '../../utils/session': session,
      '../../utils/share': load('utils/share', {
        '../config': config, './session': session, './invitation': invitation, '../services/invitation': service,
      }),
      '../../utils/invitation': invitation, '../../services/invitation': service,
    })
    const instance = page
    instance.setData = values => Object.assign(instance.data, values)
    return instance
  }
  return { open, service, invitation, navigation, calls, menus, storage, login() { token = 'invitee' } }
}

test('邀请页读取完成状态，模板保留文字和灰绿标识且不显示奖励金额', async () => {
  const env = setup()
  const page = env.open()
  page.onLoad({})
  await page.load()
  assert.deepEqual(env.menus.at(-1), ['show', 'shareAppMessage', 'shareTimeline'])
  assert.equal(page.onShareAppMessage().path, '/pages/invitation-entry/index?code=' + code)
  assert.equal(page.onShareTimeline().query, 'code=' + code)
  assert.equal(page.onShareTimeline().path, undefined)
  assert.equal(page.data.records[0].has_completed_order, false)
  assert.equal(page.data.records[1].has_completed_order, true)
  const template = fs.readFileSync(path.join(__dirname, '../pages/invitation/index.wxml'), 'utf8')
  const css = fs.readFileSync(path.join(__dirname, '../pages/invitation/index.wxss'), 'utf8')
  assert.match(template, /has_completed_order/)
  assert.match(template, /已下单/)
  assert.match(template, /未下单/)
  assert.doesNotMatch(template, /reward_amount/)
  assert.match(css, /\.order-status\.pending\s*\{\s*color:#7a726b/)
  assert.match(css, /\.order-status\.complete\s*\{\s*color:#4e7a65/)
})

test('朋友圈预览只展示公开内容，不读记录、不跳转、不写邀请关系', async () => {
  const env = setup(1154)
  let reads = 0
  env.service.getInvitations = async () => { reads++ }
  const page = env.open()
  page.onLoad({ code })
  page.onShow()
  await page.load()
  await page.onReachBottom()
  assert.equal(page.data.preview, true)
  assert.equal(reads, 0)
  assert.equal(env.calls.length + env.navigation.length + env.storage.size, 0)
  assert.deepEqual(env.menus, [['hide', 'shareAppMessage', 'shareTimeline']])
})

test('好友和朋友圈正式进入后使用相同标识，已登录只发起一次在途绑定', async () => {
  const sender = setup().open()
  await sender.load()
  for (const scene of [1007, 1155]) {
    const env = setup(scene)
    env.login()
    const page = env.open(scene === 1007 ? 'invitation-entry' : 'invitation')
    const query = scene === 1007 ? sender.onShareAppMessage().path.split('?')[1] : sender.onShareTimeline().query
    page.onLoad(Object.fromEntries(new URLSearchParams(query)))
    page.onShow?.()
    await env.invitation.consumePendingInvitation()
    assert.deepEqual(env.navigation, ['/pages/home/index'])
    assert.equal(env.calls.length, 1)
    assert.match(env.calls[0].url, /\/api\/app\/invitations\/bind$/)
    assert.equal(env.calls[0].header.Authorization, 'Bearer invitee')
    assert.equal(env.calls[0].data.invite_code, code)
    env.calls[0].success({ statusCode: 200 })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(env.storage.size, 0)
  }
})

test('朋友圈启动参数可跨登录保留，登录后按原流程绑定', () => {
  const env = setup(1155)
  env.open().onLoad({})
  assert.deepEqual(env.navigation, ['/pages/login/index'])
  assert.equal(env.storage.get('qx_pending_invitation'), code)
  assert.equal(env.calls.length, 0)
  env.login()
  env.open('login').onShow()
  assert.equal(env.calls[0].data.invite_code, code)
})

test('无效标识不提交，后续站内打开邀请页不重复使用启动参数', async () => {
  const env = setup(1155, 2)
  env.login()
  env.open().onLoad({ code: 'bad' })
  assert.equal(env.calls.length, 0)
  const page = env.open()
  page.onLoad({})
  await page.load()
  assert.equal(page.data.preview, false)
  assert.equal(page.data.total, 2)
  env.service.getInvitationCode = async () => ({ invite_code: '' })
  await page.load()
  assert.equal(page.data.code, '')
  assert.deepEqual(env.menus.at(-1), ['hide', 'shareAppMessage', 'shareTimeline'])
})

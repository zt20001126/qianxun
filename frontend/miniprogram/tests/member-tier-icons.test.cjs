const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function read(fileName) {
  return fs.readFileSync(path.join(__dirname, '..', fileName), 'utf8')
}

function run(fileName, globals) {
  const { outputText } = ts.transpileModule(read(fileName), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  vm.runInNewContext(outputText, globals, { filename: fileName })
}

const tiers = [
  { level: '普通', rule: '普通会员', points: 0, icon: 'normal' },
  { level: '银', rule: '银卡会员', points: 500, icon: 'silver' },
  { level: '金', rule: '金卡会员', points: 1000, icon: 'gold' },
  { level: '钻石', rule: '钻石会员', points: 1500, icon: 'diamond' },
]
const iconPath = tier => `/assets/profile/member-${tier.icon}.svg`

function loadPage(pageName, getMyMember, savedMember = null) {
  const memberService = {}
  run('services/member.ts', {
    exports: memberService,
    require: () => ({ request: getMyMember }),
  })
  const config = {}
  run('config.ts', { exports: config })
  const avatarUtils = {}
  run('utils/member-avatar.ts', { exports: avatarUtils, require: () => config })
  const modules = {
    '../../config': config,
    '../../utils/member-avatar': avatarUtils,
    '../../utils/navigation-fade': {},
    '../../utils/business-contact': {},
    '../../utils/invitation': {},
    '../../utils/session': { getSavedMember: () => savedMember },
    '../../services/member': memberService,
    '../../services/points': {
      getPointsRules: async () => ({
        levels: tiers.map((tier, index) => ({
          name: tier.rule,
          growth_points: tier.points,
          points_per_yuan: 30 - index * 5,
        })).reverse(),
        max_discount_rate: 0.2,
      }),
    },
  }
  let page
  run(`pages/${pageName}/index.ts`, {
    exports: {},
    require: name => modules[name],
    Page: definition => {
      page = definition
      page.setData = patch => Object.assign(page.data, patch)
    },
  })
  return page
}

test('两页根据最新会员等级更新徽记，权益与规则按各自等级显示', async () => {
  let level = ''
  const getMyMember = async () => ({
    phone: '138****1234', level, points: 0, growth_points: 0, progress_percent: 0,
  })
  const my = loadPage('my', getMyMember)
  const center = loadPage('member-center', getMyMember)

  for (const tier of tiers) {
    level = tier.level
    await my.loadMemberProfile()
    await center.loadCenter()
    assert.equal(my.data.levelIcon, iconPath(tier))
    assert.equal(center.data.currentTierIcon, iconPath(tier))
    assert.equal(center.data.tierRows.find(row => row.is_current).icon, iconPath(tier))
    assert.deepEqual(Array.from(center.data.tierRows, row => row.icon), tiers.map(iconPath))
    assert.match(read(iconPath(tier).slice(1)), /<svg\b/)
  }

  assert.match(read('pages/my/index.wxml'), /src="{{levelIcon}}"/)
  const centerTemplate = read('pages/member-center/index.wxml')
  assert.match(centerTemplate, /src="{{currentTierIcon}}"/)
  assert.equal(centerTemplate.match(/src="{{item\.icon}}"/g).length, 2)
})

test('我的页面请求失败时按缓存成长积分显示对应徽记', async () => {
  const cached = { phone: '138****1234', growth_points: 0 }
  const my = loadPage('my', async () => { throw new Error('请求失败') }, cached)

  for (const tier of tiers) {
    cached.growth_points = tier.points
    await my.loadMemberProfile()
    assert.equal(my.data.levelLabel, tier.rule)
    assert.equal(my.data.levelIcon, iconPath(tier))
  }
})

test('我的页面刷新失败保留缓存，重试成功后更新资料并清除提示', async () => {
  const cached = { phone: '138****1234', nickname: '原昵称', growth_points: 0 }
  let fail = true
  let calls = 0
  const my = loadPage('my', async () => {
    calls++
    if (fail) throw new Error('网络异常')
    return { phone: '138****1234', nickname: '新昵称', level: '银' }
  }, cached)

  await my.loadMemberProfile()
  assert.equal(my.data.nickname, '原昵称')
  assert.equal(my.data.profileRefreshFailed, true)
  assert.equal(my.data.profileRefreshing, false)

  fail = false
  my.onProfileRetry()
  my.onProfileRetry()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls, 2)
  assert.equal(my.data.nickname, '新昵称')
  assert.equal(my.data.profileRefreshFailed, false)
  assert.equal(my.data.profileRefreshing, false)
})

test('会员中心刷新失败时保留上次数据，重试成功后清除错误', async () => {
  let fail = false
  let points = 260
  const center = loadPage('member-center', async () => {
    if (fail) throw new Error('网络异常')
    return { phone: '138****1234', level: '普通', points, growth_points: points, progress_percent: 52 }
  })

  await center.loadCenter()
  assert.equal(center.data.availablePointsDisplay, '260')
  fail = true
  await center.loadCenter()
  assert.equal(center.data.availablePointsDisplay, '260')
  assert.ok(center.data.errorMessage)
  fail = false
  points = 300
  await center.loadCenter()
  assert.equal(center.data.availablePointsDisplay, '300')
  assert.equal(center.data.errorMessage, '')
})

test('动态引用的四个徽记均显式纳入微信小程序包', () => {
  const { packOptions } = JSON.parse(read('project.config.json'))
  for (const tier of tiers) {
    assert.ok(packOptions.include.some(item =>
      item.type === 'file' && item.value === iconPath(tier).slice(1)
    ), `缺少打包资源 ${iconPath(tier)}`)
  }
})

test('个人信息保存头像和昵称后，返回我的页面立即显示已保存资料', async () => {
  const defaultAvatar = '/assets/member-default-avatar.jpg'
  const newAvatar = 'https://cos.example.test/signed-avatar.png'
  let cached = { id: 1, phone: '13800001234', nickname: '1234', avatar: '/assets/member-default-avatar.png', growth_points: 0 }
  let page
  let returned = false
  let putRequests = 0
  const memberService = {}
  run('services/member.ts', {
    exports: memberService,
    require: () => ({ request: async (options) => {
      assert.equal(options.url, '/api/app/members/me')
      if (options.method === 'PUT') {
        putRequests++
        assert.equal(options.data.nickname, '南浔访客')
        assert.equal(options.data.avatar_base64, 'YQ==')
        return { id: 1, phone: '138****1234', nickname: '南浔访客', avatar: newAvatar }
      }
      return cached
    } }),
  })
  const config = {}
  run('config.ts', { exports: config })
  config.DEFAULT_AVATAR_PATH = defaultAvatar
  const avatarUtils = {}
  run('utils/member-avatar.ts', { exports: avatarUtils, require: () => config })
  const modules = {
    '../../config': config,
    '../../services/member': memberService,
    '../../utils/member-avatar': avatarUtils,
    '../../utils/navigation-fade': {},
    '../../utils/session': {
      getSavedMember: () => cached,
      getValidToken: () => 'member-token',
      saveCurrentMember: (member) => { cached = member },
    },
  }
  run('pages/personal-info/index.ts', {
    exports: {},
    require: name => modules[name],
    Page: definition => {
      page = definition
      page.setData = patch => Object.assign(page.data, patch)
    },
    wx: {
      chooseMedia: ({ success, complete }) => {
        success({ tempFiles: [{ tempFilePath: 'wxfile://selected.png', size: 1 }] })
        complete()
      },
      compressImage: ({ success }) => success({ tempFilePath: 'wxfile://compressed.png' }),
      getFileSystemManager: () => ({ readFile: ({ success }) => success({ data: 'YQ==' }) }),
      showToast: () => {},
      navigateBack: () => { returned = true },
    },
  })

  await page.loadProfile()
  assert.equal(page.data.avatar, defaultAvatar)
  assert.equal(page.data.nickname, '1234')
  page.onNicknameInput({ detail: { value: '  南浔访客  ' } })
  page.onChooseAvatar()
  assert.equal(page.data.avatarDraft, 'wxfile://selected.png')
  await Promise.all([page.onSave(), page.onSave()])
  assert.equal(putRequests, 1)
  assert.equal(returned, true)
  assert.equal(cached.phone, '13800001234')

  const my = loadPage('my', async () => { throw new Error('暂时离线') }, cached)
  const refresh = my.loadMemberProfile()
  assert.equal(my.data.nickname, '南浔访客')
  assert.equal(my.data.avatar, newAvatar)
  await refresh
})

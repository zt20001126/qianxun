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
  const modules = {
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

test('动态引用的四个徽记均显式纳入微信小程序包', () => {
  const { packOptions } = JSON.parse(read('project.config.json'))
  for (const tier of tiers) {
    assert.ok(packOptions.include.some(item =>
      item.type === 'file' && item.value === iconPath(tier).slice(1)
    ), `缺少打包资源 ${iconPath(tier)}`)
  }
})

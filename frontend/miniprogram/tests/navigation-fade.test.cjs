const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function read(file) {
  return fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
}

test('原生导航栏过渡到浅杏色，每个页面独立恢复原底色', () => {
  const calls = []
  const exports = {}
  const { outputText } = ts.transpileModule(read('utils/navigation-fade.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  vm.runInNewContext(outputText, {
    exports,
    wx: { setNavigationBarColor: options => calls.push(options) },
  })

  const first = {}
  const second = {}
  const warmPage = {}
  for (const scrollTop of [0, 16, 16, 32, 64, 100]) {
    exports.fadeNativeNavigation.call(first, { scrollTop })
  }
  exports.fadeNativeNavigation.call(second, { scrollTop: 0 })
  exports.fadeNativeNavigation.call(first, { scrollTop: -1 })
  exports.fadeWarmNativeNavigation.call(warmPage, { scrollTop: 64 })
  exports.fadeWarmNativeNavigation.call(warmPage, { scrollTop: 0 })

  assert.deepEqual(calls.map(call => call.backgroundColor), [
    '#f9f3eb', '#f8eee4', '#f5e5d6', '#faf7f2', '#f5e5d6', '#fbf5ef',
  ])
  assert.ok(calls.every(call => call.frontColor === '#000000'))
})

test('主包和分包的内容页按导航栏类型接入滚动渐变', () => {
  const app = JSON.parse(read('app.json'))
  const routes = [
    ...app.pages,
    ...app.subpackages.flatMap(pack => pack.pages.map(page => `${pack.root}/${page}`)),
  ]
  for (const route of routes) {
    if (route === 'pages/invitation-entry/index') continue

    const config = JSON.parse(read(route + '.json'))
    const script = read(route + '.ts')
    if (route === 'packages/traffic-guide-2/index') {
      // 交通总览是固定全屏地图，不存在需要滚动渐变的内容区。
      assert.match(read(route + '.wxml'), /<map\b[^>]*id="tour-map"/)
      assert.doesNotMatch(script, /onPageScroll/)
      continue
    }
    if (config.navigationStyle === 'custom') {
      assert.match(script, /onPageScroll: fadeCustomNavigation/, route)
      assert.match(read(route + '.wxml'), /class="qx-scroll-navigation-background" style="opacity: \{\{navigationBackgroundOpacity\}\};"/, route)
      continue
    }

    const handler = config.navigationBarBackgroundColor?.toLowerCase() === '#fbf5ef'
      ? 'fadeWarmNativeNavigation'
      : 'fadeNativeNavigation'
    if (route === 'pages/around-guide/index') {
      // 周边游玩同时处理地图收起，通过包装方法调用导航渐变。
      assert.match(script, /onPageScroll\(event:[^)]*\)\s*\{\s*fadeNativeNavigation\.call\(this, event\)/, route)
      continue
    }
    assert.match(script, new RegExp(`onPageScroll: ${handler},`), route)
  }
})

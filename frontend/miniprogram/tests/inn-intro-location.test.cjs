const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

test('民宿介绍的位置入口打开门店地图，失败时仍可复制详细地址', () => {
  const pagePath = path.join(__dirname, '../pages/inn-intro/index')
  const source = fs.readFileSync(pagePath + '.ts', 'utf8')
  const markup = fs.readFileSync(pagePath + '.wxml', 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })

  let page
  let destination
  let toast
  let copiedAddress
  vm.runInNewContext(outputText, {
    exports: {},
    require: () => ({}),
    Page: definition => { page = definition },
    wx: {
      openLocation: options => { destination = options },
      showToast: options => { toast = options },
      setClipboardData: options => { copiedAddress = options.data },
    },
  }, { filename: pagePath + '.ts' })

  assert.match(markup, /<view[^>]*bindtap="onOpenLocationTap"[^>]*aria-role="button"/)
  page.onOpenLocationTap()
  assert.equal(destination.name, '芊浔民舍（百间楼店）')
  assert.equal(destination.address, '南浔区宝善街167-3')
  assert.equal(destination.latitude, 30.881642)
  assert.equal(destination.longitude, 120.429176)
  assert.equal(page.data.location.address, destination.address)

  destination.fail()
  assert.equal(toast.title, '地图打开失败，可复制地址')
  assert.match(markup, /<button[^>]*bindtap="onAddressTap"/)
  page.onAddressTap()
  assert.equal(copiedAddress, destination.address)
})

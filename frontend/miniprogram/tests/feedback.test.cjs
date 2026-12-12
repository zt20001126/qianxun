const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')

function setupPage() {
  const requests = []
  let page
  const navigations = []
  const wx = { showToast() {}, switchTab: options => navigations.push(options.url) }
  const transpile = file => ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const service = {}
  vm.runInNewContext(transpile('services/feedback.ts'), {
    exports: service,
    require: () => ({
      request: options => new Promise((resolve, reject) => requests.push({ options, resolve, reject })),
    }),
  })
  vm.runInNewContext(transpile('pages/feedback/index.ts'), {
    exports: {},
    Error,
    require: name => name.includes('services/feedback') ? service : {},
    Page: config => { page = config },
    wx,
  })
  page.setData = patch => Object.assign(page.data, patch)
  return { page, requests, navigations }
}

test('意见反馈入口在联系我们下方，显示与其他卡片一致的浅色图案', () => {
  assert.ok(JSON.parse(read('app.json')).pages.includes('pages/feedback/index'))
  const my = read('pages/my/index.wxml')
  assert.match(my, /联系我们[\s\S]*bindtap="onFeedbackTap"[\s\S]*class="contact-art" src="\/assets\/icons\/message-circle\.svg"[\s\S]*退出登录/)
  assert.doesNotMatch(read('pages/feedback/index.wxml'), /手机号|feedback-note/)
})

test('空白不能提交，连点只发一次，成功后确认才返回我的', async () => {
  const { page, requests, navigations } = setupPage()
  page.onContentInput({ detail: { value: '   ' } })
  await page.onSubmit()
  page.onReturnToMy()
  assert.equal(requests.length, 0)
  assert.deepEqual(navigations, [])

  page.onContentInput({ detail: { value: '第一行\n第二行' } })
  const pending = page.onSubmit()
  await page.onSubmit()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].options.url, '/api/app/feedback')
  assert.equal(requests[0].options.method, 'POST')
  assert.equal(JSON.stringify(requests[0].options.data), JSON.stringify({ content: '第一行\n第二行' }))
  requests[0].resolve()
  await pending
  assert.equal(page.data.submitted, true)
  assert.equal(page.data.submitting, false)
  assert.deepEqual(navigations, [])
  await page.onSubmit()
  assert.equal(requests.length, 1)
  page.onReturnToMy()
  assert.deepEqual(navigations, ['/pages/my/index'])
})

test('成功弹窗展示已收到、请勿重复提交和返回按钮', () => {
  const template = read('pages/feedback/index.wxml')
  assert.match(template, /wx:if="{{submitted}}" class="feedback-success-overlay"/)
  assert.match(template, /已提交<\/text>[\s\S]*已收到你的意见反馈。<\/text>[\s\S]*请勿重复提交。<\/text>/)
  assert.match(template, /bindtap="onReturnToMy">返回我的<\/button>/)
})

test('提交失败保留正文并提示原因', async () => {
  const { page, requests, navigations } = setupPage()
  page.onContentInput({ detail: { value: '保留我的文字' } })
  const pending = page.onSubmit()
  requests[0].reject(new Error('反馈发送失败，请稍后重试'))
  await pending
  assert.equal(page.data.content, '保留我的文字')
  assert.equal(page.data.errorMessage, '反馈发送失败，请稍后重试')
  assert.equal(page.data.submitting, false)
  assert.equal(page.data.submitted, false)
  assert.deepEqual(navigations, [])
})

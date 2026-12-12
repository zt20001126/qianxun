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
  let navigations = 0
  const wx = { showToast() {}, navigateBack() { navigations++ } }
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
  return { page, requests, navigations: () => navigations }
}

test('意见反馈入口在联系我们下方，显示与其他卡片一致的浅色图案', () => {
  assert.ok(JSON.parse(read('app.json')).pages.includes('pages/feedback/index'))
  const my = read('pages/my/index.wxml')
  assert.match(my, /联系我们[\s\S]*bindtap="onFeedbackTap"[\s\S]*class="contact-art" src="\/assets\/icons\/message-circle\.svg"[\s\S]*退出登录/)
  assert.doesNotMatch(read('pages/feedback/index.wxml'), /手机号|feedback-note/)
})

test('空白不能提交，提交中连点只有一次请求，成功后返回', async () => {
  const { page, requests, navigations } = setupPage()
  page.onContentInput({ detail: { value: '   ' } })
  await page.onSubmit()
  assert.equal(requests.length, 0)

  page.onContentInput({ detail: { value: '第一行\n第二行' } })
  const pending = page.onSubmit()
  await page.onSubmit()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].options.url, '/api/app/feedback')
  assert.equal(requests[0].options.method, 'POST')
  assert.equal(JSON.stringify(requests[0].options.data), JSON.stringify({ content: '第一行\n第二行' }))
  requests[0].resolve()
  await pending
  await page.onSubmit()
  assert.equal(navigations(), 1)
  assert.equal(requests.length, 1)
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
  assert.equal(navigations(), 0)
})

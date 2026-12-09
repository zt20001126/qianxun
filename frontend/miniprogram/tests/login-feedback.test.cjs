const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

test('微信手机号授权失败时显示顾客可操作的提示', async () => {
  let page
  const source = fs.readFileSync(path.join(__dirname, '../pages/login/index.ts'), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  vm.runInNewContext(code, {
    exports: {},
    require: id => id === '../../config' ? { PAGE_PHOTOS: {} } : {},
    Page: value => { page = value },
    wx: {},
  })
  const instance = { ...page, data: { ...page.data, agreedTerms: true }, setData(patch) { Object.assign(this.data, patch) } }
  await instance.onPhoneAuthorized({ detail: { errMsg: 'api disabled', errno: 123 } })
  assert.equal(instance.data.errorMessage, '手机号授权未完成，请重试或联系民宿。')
  assert.equal(instance.data.loading, false)
})

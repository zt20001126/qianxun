const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function runModule(file, context) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, ...context })
  return exports
}

function mountLogin({ login, wx } = {}) {
  let page
  const config = runModule('config.ts', {})
  const contact = runModule('utils/business-contact.ts', { require: () => config, wx })
  runModule('pages/login/index.ts', {
    Error,
    require(id) {
      if (id === '../../config') return config
      if (id === '../../services/auth') return { login }
      if (id === '../../utils/business-contact') return contact
      return {}
    },
    Page: value => { page = value },
    wx,
  })
  return { ...page, data: { ...page.data, agreedTerms: true }, setData(patch) { Object.assign(this.data, patch) } }
}

test('微信手机号授权失败时显示顾客可操作的提示', async () => {
  const instance = mountLogin()
  await instance.onPhoneAuthorized({ detail: { errMsg: 'api disabled', errno: 123 } })
  assert.equal(instance.data.errorMessage, '手机号授权未完成，请重试或联系民宿。')
  assert.equal(instance.data.loading, false)
})

test('微信绑定冲突打开弹窗，用户点击后才能拨打商家电话', async () => {
  const calls = []
  const instance = mountLogin({
    login: async () => { throw new Error('账号绑定信息存在冲突，请联系管理员处理') },
    wx: {
      login: ({ success }) => success({ code: 'login-code' }),
      makePhoneCall: ({ phoneNumber }) => calls.push(phoneNumber),
    },
  })
  await instance.onPhoneAuthorized({ detail: { code: 'phone-code' } })
  assert.equal(instance.data.bindingConflictVisible, true)
  assert.equal(instance.data.errorMessage, '')
  assert.equal(instance.data.loading, false)
  assert.deepEqual(calls, [])
  instance.contactBusiness()
  assert.deepEqual(calls, [runModule('config.ts', {}).STORE_CONTACT_PHONE])
  instance.closeBindingConflict()
  assert.equal(instance.data.bindingConflictVisible, false)
})

test('其他微信登录错误仍在表单中显示', async () => {
  const instance = mountLogin({
    login: async () => { throw new Error('网络连接失败，请检查网络后重试') },
    wx: { login: ({ success }) => success({ code: 'login-code' }) },
  })
  await instance.onPhoneAuthorized({ detail: { code: 'phone-code' } })
  assert.equal(instance.data.bindingConflictVisible, false)
  assert.equal(instance.data.errorMessage, '网络连接失败，请检查网络后重试')
})

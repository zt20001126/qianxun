const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
const guideRoute = 'pages/nanxun-intro/index'

function loadModule(file, globals) {
  const { outputText } = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports, ...globals }, { filename: file })
  return exports
}

test('首页两个入口都打开已注册的独立入住指南', () => {
  const home = read('pages/home/index.wxml')
  const pageConfig = JSON.parse(read(`${guideRoute}.json`))
  const template = read(`${guideRoute}.wxml`)

  assert.ok(JSON.parse(read('app.json')).pages.includes(guideRoute))
  assert.equal(home.split(`url="/${guideRoute}"`).length - 1, 2)
  assert.match(home, /<image src="\/assets\/home-booking\/guide\.svg"[^>]*\/><\/view>\s*<text>入住指南<\/text>/)
  assert.match(read('assets/home-booking/guide.svg'), /stroke="#804421"/)
  assert.doesNotMatch(home, /了解南浔/)
  assert.equal(pageConfig.navigationBarTitleText, '入住指南')
  assert.doesNotMatch(template, /南浔古镇/)
  assert.match(template, /bindtap="onCopyPassword"/)
  assert.match(template, /bindtap="onContactTap"/)
})

test('入住指南展示已确认的时间，复制客房密码并呼叫管家', () => {
  let page
  let clipboard
  let phoneNumber
  let toast
  const wx = {
    setClipboardData(options) { clipboard = options },
    makePhoneCall(options) { phoneNumber = options.phoneNumber },
    showToast(options) { toast = options },
  }
  const config = loadModule('config.ts')
  const businessContact = loadModule('utils/business-contact.ts', { require: () => config, wx })

  loadModule(`${guideRoute}.ts`, {
    require(name) {
      if (name === '../../utils/business-contact') return businessContact
      if (name === '../../utils/share') return loadModule('utils/share.ts', { require: () => config })
      if (name === '../../utils/navigation-fade') return { fadeNativeNavigation() {} }
      throw new Error(`Unexpected import ${name}`)
    },
    Page(options) { page = options },
    wx,
  })

  assert.equal(page.data.checkInTime, '14:00')
  assert.equal(page.data.checkOutTime, '12:00')
  assert.equal(page.data.breakfastEndTime, '09:00')
  page.onCopyPassword()
  assert.equal(clipboard.data, '88888888')
  clipboard.fail()
  assert.equal(toast.title, '复制失败，请手动输入密码')
  page.onContactTap()
  assert.equal(phoneNumber, config.STORE_CONTACT_PHONE)
})

test('客控口令使用包内音频，支持暂停、切换、重试和离页释放', () => {
  let page
  let toast
  const players = []
  const writtenPaths = []
  const wx = {
    env: { USER_DATA_PATH: 'wxfile://usr' },
    getFileSystemManager() {
      return {
        readFileSync(file) { return fs.readFileSync(path.join(__dirname, '..', file)) },
        writeFileSync(file, data) {
          assert.ok(data.length > 1000)
          writtenPaths.push(file)
        },
      }
    },
    createInnerAudioContext() {
      const player = {
        onPlay(callback) { this.played = callback },
        onPause(callback) { this.paused = callback },
        onEnded(callback) { this.ended = callback },
        onError(callback) { this.failed = callback },
        play() { this.played() },
        pause() { this.paused() },
        destroy() { this.destroyed = true },
      }
      players.push(player)
      return player
    },
    showToast(options) { toast = options },
  }

  loadModule(`${guideRoute}.ts`, {
    require: () => ({}),
    Page(options) {
      page = { ...options, setData(patch) { Object.assign(this.data, patch) } }
    },
    wx,
  })
  const tap = id => page.onVoiceTap({ currentTarget: { dataset: { id } } })
  const { include } = JSON.parse(read('project.config.json')).packOptions
  assert.ok(include.some(entry => entry.type === 'folder' && entry.value === 'assets/stay-guide'))
  assert.match(read(`${guideRoute}.wxml`), /bindtap="onVoiceTap"/)
  assert.deepEqual(Array.from(page.data.voiceExamples, example => example.command), [
    '小度小度，打开窗帘', '小度小度，打开灯光', '小度小度，关闭所有灯光', '小度小度，打开电视',
  ])

  tap('open-curtains')
  assert.equal(page.data.voiceState, 'playing')
  tap('open-curtains')
  assert.equal(page.data.voiceState, 'paused')
  tap('open-curtains')
  assert.equal(page.data.voiceState, 'playing')
  assert.equal(players.length, 1)

  tap('turn-on-lights')
  assert.equal(players[0].destroyed, true)
  players[0].failed()
  assert.equal(page.data.activeVoiceId, 'turn-on-lights')
  assert.equal(toast, undefined)
  players[1].ended()
  assert.equal(page.data.voiceState, 'idle')

  tap('turn-on-tv')
  players[2].failed()
  assert.equal(toast.title, '语音播放失败，请重试')
  assert.equal(page.data.voiceState, 'idle')
  tap('turn-on-tv')
  assert.equal(page.data.voiceState, 'playing')
  page.onHide()
  assert.equal(players[3].destroyed, true)
  assert.equal(page.data.voiceState, 'idle')
  assert.equal(players[3].src, writtenPaths[3])

  tap('turn-off-all-lights')
  assert.equal(page.data.voiceState, 'playing')
  assert.equal(players[4].src, 'wxfile://usr/stay-guide-turn-off-all-lights.mp3')
  players[4].ended()
  assert.equal(page.data.voiceState, 'idle')
})

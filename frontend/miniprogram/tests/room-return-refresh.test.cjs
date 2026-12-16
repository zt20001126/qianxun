const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const checkIn = '2026-12-01'
const checkOut = '2026-12-04'
const room = { id: 1, price: '100.00', name: '测试房', images: [], facilities: [] }

function createPage(name, roomService, wx = {}) {
  const modules = {
    '../../config': { PAGE_PHOTOS: {} },
    '../../services/rooms': roomService,
    '../../utils/invitation': { consumePendingInvitation() {} },
    '../../utils/stay-date': {
      addDays: () => checkOut,
      daysBetween: () => 3,
      getBookingDateWindow: () => ({
        today: checkIn, lastCheckInDate: '2027-02-27', lastSelectableDate: '2027-02-28',
      }),
    },
  }
  let definition
  const source = fs.readFileSync(path.join(__dirname, '../pages', name, 'index.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  vm.runInNewContext(outputText, {
    exports: {},
    require: id => modules[id] || {},
    Page: value => { definition = value },
    // 首页头图依据状态栏和胶囊位置预留导航高度。
    wx: {
      setNavigationBarTitle() {},
      getSystemInfoSync: () => ({ statusBarHeight: 20 }),
      getMenuButtonBoundingClientRect: () => ({ top: 26, height: 32 }),
      ...wx,
    },
  })
  return {
    ...definition,
    data: structuredClone(definition.data),
    setData(patch) {
      for (const [key, value] of Object.entries(patch)) {
        const area = /^rooms\[(\d+)\]\.areaLabel$/.exec(key)
        if (area) this.data.rooms[Number(area[1])].areaLabel = value
        else this.data[key] = value
      }
    },
  }
}

test('首页头图加载成功后才显示划船动效', () => {
  const page = createPage('home', {})
  assert.equal(page.data.heroReady, false)
  page.onHeroLoad()
  assert.equal(page.data.heroReady, true)
})

for (const name of ['home', 'rooms', 'room-detail']) {
  test(name + ' 返回页面时刷新原行程的锁房或退款状态', async () => {
    let available = true
    const requests = []
    const page = createPage(name, {
      async listRooms(start, end) {
        requests.push([start, end])
        return available ? [room] : []
      },
      async getRoomDetail() { return room },
      async checkRoomAvailability(id, start, end) {
        requests.push([start, end])
        return { available, room_amount: '100.00' }
      },
    })
    const visibleRoomCount = () => {
      if (name === 'home') return page.data.roomCount
      if (name === 'rooms') return page.data.rooms.length
      return Number(page.data.availability?.available)
    }
    const loading = page.onLoad({ id: '1', check_in: checkIn, check_out: checkOut })
    await page.onShow?.()
    await loading
    assert.equal(visibleRoomCount(), 1)

    available = false
    await page.onShow?.()
    assert.equal(visibleRoomCount(), 0)

    available = true
    await page.onShow?.()
    assert.equal(visibleRoomCount(), 1)
    assert.deepEqual(requests, Array.from({ length: 3 }, () => [checkIn, checkOut]))
  })
}

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { resolve, promise }
}

test('列表先展示摘要，各房面积独立补齐，返回复核期间保留卡片', async () => {
  const slowDetail = deferred()
  const refresh = deferred()
  let count = 0
  const page = createPage('rooms', {
    listRooms: () => ++count === 1 ? [room, { ...room, id: 2 }] : refresh.promise,
    getRoomDetail: id => id === 1 ? slowDetail.promise : { area: 28 },
  })
  page.onLoad({ check_in: checkIn, check_out: checkOut })
  const first = page.onShow()
  await new Promise(setImmediate)
  assert.equal(page.data.loading, false)
  assert.equal(page.data.rooms[0].name, room.name)
  assert.equal(page.data.rooms[0].priceLabel, '100')
  assert.equal(page.data.rooms[0].areaLabel, '—')
  assert.equal(page.data.rooms[1].areaLabel, '28㎡')
  slowDetail.resolve({ area: 32 })
  await first
  const previous = page.data.rooms
  const returning = page.onShow()
  assert.equal(page.data.loading, false)
  assert.equal(page.data.rooms, previous)
  refresh.resolve([room])
  await returning
  assert.equal(page.data.rooms.length, 1)
  assert.equal(page.data.rooms[0].areaLabel, '32㎡')
})

test('换日期立即清空旧价，忽略迟到的列表和面积', async () => {
  const oldDetail = deferred()
  const oldList = deferred()
  const newList = deferred()
  const lists = [[room], oldList.promise, newList.promise]
  let details = 0
  const page = createPage('rooms', {
    listRooms: () => lists.shift(),
    getRoomDetail: () => ++details === 1 ? oldDetail.promise : { area: 36 },
  })
  page.onLoad({ check_in: checkIn, check_out: checkOut })
  const first = page.onShow()
  await new Promise(setImmediate)
  const refresh = page.onShow()
  const changed = page.onCalendarConfirm({ detail: { checkIn: checkOut, checkOut: '2026-12-07' } })
  assert.equal(page.data.rooms.length, 0)
  assert.equal(page.data.loading, true)
  newList.resolve([{ ...room, price: '200.00' }])
  await changed
  oldDetail.resolve({ area: 20 })
  oldList.resolve([room])
  await Promise.all([first, refresh])
  assert.equal(page.data.rooms[0].priceLabel, '200')
  assert.equal(page.data.rooms[0].areaLabel, '36㎡')
})

test('卡片和按钮连续点击只跳转一次，加载时展示同房封面，返回或跳转失败后可再打开', async () => {
  const navigations = []
  const list = createPage('rooms', {
    listRooms: async () => [{ ...room, images: ['cover.jpg'] }], getRoomDetail: async () => room,
  }, { navigateTo: options => navigations.push(options), showToast() {} })
  list.onLoad({ check_in: checkIn, check_out: checkOut })
  await list.onShow()
  const tap = { currentTarget: { dataset: { roomId: room.id } } }
  list.onRoomTap(tap)
  list.onRoomTap(tap)
  assert.equal(navigations.length, 1)
  assert.equal(navigations[0].url, '/pages/room-detail/index?id=1&check_in=' + checkIn + '&check_out=' + checkOut)

  const response = deferred()
  const detail = createPage('room-detail', {
    getRoomDetail: () => response.promise, checkRoomAvailability: async () => ({ available: true }),
  })
  const listeners = new Map()
  const channel = { once: (key, callback) => listeners.set(key, callback), emit: (key, value) => listeners.get(key)(value) }
  detail.getOpenerEventChannel = () => channel
  const opening = detail.onLoad({ id: '1', check_in: checkIn, check_out: checkOut })
  navigations[0].success({ eventChannel: channel })
  assert.equal(detail.data.preview.name, room.name)
  assert.equal(detail.data.preview.cover, 'cover.jpg')
  assert.equal(detail.data.room, null)
  response.resolve(room)
  await opening
  assert.equal(detail.data.preview, null)
  assert.equal(detail.data.room, room)

  await list.onShow()
  list.onRoomTap(tap)
  navigations[1].fail()
  list.onRoomTap(tap)
  assert.equal(navigations.length, 3)
})

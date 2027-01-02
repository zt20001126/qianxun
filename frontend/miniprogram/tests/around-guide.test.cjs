const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const root = path.join(__dirname, '..')
function load(file, dependencies = {}, globals = {}) {
  const source = fs.readFileSync(path.join(root, file), 'utf8')
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  vm.runInNewContext(output, { exports, require: name => dependencies[name], ...globals }, { filename: file })
  return exports
}

function setup() {
  const config = { GUIDE_IMAGE_BASE_URL: 'https://example.test/guides/', NANXUN_GUIDE_IMAGE: 'https://example.test/map.webp' }
  const guide = load('pages/around-guide/guide-data.ts', { '../../config': config })
  const players = []
  const toasts = []
  const previews = []
  const scrolls = []
  const navigationScrolls = []
  let page
  const wx = {
    nextTick: callback => callback(),
    pageScrollTo: options => scrolls.push(options.scrollTop),
    showToast: options => toasts.push(options.title),
    previewImage: options => previews.push(options),
    createInnerAudioContext() {
      const callbacks = {}
      const player = {
        callbacks, stopped: false, destroyed: false,
        onPlay: fn => { callbacks.play = fn }, onPause: fn => { callbacks.pause = fn },
        onEnded: fn => { callbacks.ended = fn }, onError: fn => { callbacks.error = fn },
        play() { callbacks.play() }, pause() { callbacks.pause() },
        stop() { this.stopped = true }, destroy() { this.destroyed = true },
      }
      players.push(player)
      return player
    },
  }
  load('pages/around-guide/index.ts', {
    '../../utils/share': load('utils/share.ts', { '../config': { PAGE_PHOTOS: {} } }),
    '../../config': config, '../../utils/navigation-fade': {
      fadeNativeNavigation(event) { navigationScrolls.push({ page: this, scrollTop: event.scrollTop }) },
    }, './guide-data': guide,
  }, { Page: value => { page = value }, wx })
  page.setData = (patch, callback) => { Object.assign(page.data, patch); if (callback) callback() }
  page.createSelectorQuery = () => ({ selectAll: () => ({ boundingClientRect: callback => ({ exec: () => callback([{ height: 900 }, { height: 1234 }, { height: 1100 }]) }) }) })
  const event = id => ({ currentTarget: { dataset: { id } } })
  return { page, guide, players, toasts, previews, scrolls, navigationScrolls, event }
}

test('滚动周边游玩页面时同时更新导航渐变和地图状态', () => {
  const { page, navigationScrolls } = setup()
  page.onPageScroll({ scrollTop: 48 })
  assert.equal(navigationScrolls.length, 1)
  assert.equal(navigationScrolls[0].page, page)
  assert.equal(navigationScrolls[0].scrollTop, 48)
  assert.equal(page.data.mapExpanded, false)
})

test('地图向下浏览后收起，手动展开后按新的下滑距离收起', () => {
  const { page, scrolls } = setup()
  assert.equal(page.data.mapExpanded, true)
  page.onPageScroll({ scrollTop: 47 })
  assert.equal(page.data.mapExpanded, true)
  page.onPageScroll({ scrollTop: 48 })
  assert.equal(page.data.mapExpanded, false)
  assert.deepEqual(scrolls, [0])
  page.onExpandMap()
  page.onPageScroll({ scrollTop: 20 })
  assert.equal(page.data.mapExpanded, true)
  page.onCollapseMap()
  assert.equal(page.data.mapExpanded, false)
  page.onExpandMap()
  page.onPageScroll({ scrollTop: 67 })
  assert.equal(page.data.mapExpanded, true)
  page.onPageScroll({ scrollTop: 68 })
  assert.equal(page.data.mapExpanded, false)
})

test('向上滑动自动收起地图，横向切换和向下滑动不触发', () => {
  const { page } = setup()
  const start = () => page.onPageTouchStart({ touches: [{ clientX: 100, clientY: 200 }] })
  start()
  page.onPageTouchEnd({ changedTouches: [{ clientX: 30, clientY: 190 }] })
  assert.equal(page.data.mapExpanded, true)
  start()
  page.onPageTouchEnd({ changedTouches: [{ clientX: 100, clientY: 260 }] })
  assert.equal(page.data.mapExpanded, true)
  start()
  page.onPageTouchEnd({ changedTouches: [{ clientX: 95, clientY: 145 }] })
  assert.equal(page.data.mapExpanded, false)
})

test('保留地图并展示三类共二十四项，各项具有图片、介绍和音频', () => {
  const { page, guide } = setup()
  assert.equal(page.data.guideImage, 'https://example.test/map.webp')
  assert.deepEqual(Array.from(page.data.categories, item => [item.id, item.items.length]), [
    ['attractions', 12], ['performances', 6], ['food', 6],
  ])
  assert.equal(new Set(guide.GUIDE_ITEMS.map(item => item.id)).size, 24)
  for (const item of guide.GUIDE_ITEMS) {
    assert.ok(item.title && item.description && item.imageUrl.endsWith('.webp') && item.audioUrl.endsWith('.mp3'))
  }
})

test('从目录进入三处新增景点后播放各自的中文讲解', () => {
  const { page, players, event } = setup()
  const entries = page.data.categories[0].items
  for (const title of ['象门旧藏艺术馆', '金氏故居', '庞氏旧宅']) {
    const index = entries.findIndex(item => item.title === title)
    assert.ok(index >= 0)
    const item = entries[index]
    page.onOpenDirectory()
    page.onSelectEntry({ currentTarget: { dataset: { categoryIndex: 0, index } } })
    assert.equal(page.data.currentIndex, index)
    assert.equal(item.imageLabel, 'AI 示意图')
    assert.ok(item.imageUrl.includes('/image/' + item.id + '-'))
    page.onToggleAudio(event(item.id))
    assert.equal(players.at(-1).src, item.audioUrl)
    assert.ok(item.audioUrl.includes('/audio/' + item.id + '-'))
  }
  assert.equal(new Set(players.map(player => player.src)).size, 3)
})

test('所有分类按最长内容统一高度，切换卡片后保持不变', () => {
  const { page, event } = setup()
  page.onReady()
  assert.equal(page.data.cardHeight, 1234)
  page.onSelectCategory(event('food'))
  page.onCardChange({ detail: { current: 2 } })
  assert.equal(page.data.cardHeight, 1234)
  page.onResize()
  assert.equal(page.data.cardHeight, 1234)
})

test('分类、滑动和目录切换卡片时正确停止语音', () => {
  const { page, players, event } = setup()
  page.onReady()
  assert.equal(page.data.cardHeight, 1234)
  page.onOpenDirectory()
  assert.equal(page.data.directoryOpen, true)
  page.onSelectEntry({ currentTarget: { dataset: { categoryIndex: 0, index: 1 } } })
  assert.equal(page.data.currentIndex, 1)
  assert.equal(page.data.directoryOpen, false)
  page.onToggleAudio(event('nanxun'))
  assert.equal(page.data.audioState, 'playing')
  page.onToggleAudio(event('nanxun'))
  assert.equal(page.data.audioState, 'paused')
  page.onToggleAudio(event('nanxun'))
  assert.equal(page.data.audioState, 'playing')
  page.onToggleAudio(event('xiaolianzhuang'))
  assert.equal(players[0].destroyed, true)
  assert.equal(page.data.activeId, 'xiaolianzhuang')
  players[0].callbacks.error()
  assert.equal(page.data.activeId, 'xiaolianzhuang')
  page.onCardChange({ detail: { current: 2 } })
  assert.equal(players[1].destroyed, true)
  assert.equal(page.data.audioState, 'idle')
  page.onToggleAudio(event('pingtan'))
  page.onSelectCategory(event('performances'))
  assert.equal(page.data.categoryIndex, 1)
  assert.equal(page.data.currentIndex, 0)
  assert.equal(players[2].destroyed, true)
  page.onToggleAudio(event('pingtan'))
  page.onHide()
  assert.equal(players[3].destroyed, true)
  assert.equal(page.data.activeId, '')
})

test('统一目录可跨分类定位并停止当前语音', () => {
  const { page, players, event } = setup()
  const markup = fs.readFileSync(path.join(root, 'pages/around-guide/index.wxml'), 'utf8')
  assert.match(markup, /wx:for="{{categories}}" wx:key="id" wx:for-item="category"/)
  assert.match(markup, /directory-group-title">{{category.name}}/)
  page.onToggleAudio(event('nanxun'))
  page.onOpenDirectory()
  page.onSelectEntry({ currentTarget: { dataset: { categoryIndex: 2, index: 1 } } })
  assert.equal(page.data.categoryIndex, 2)
  assert.equal(page.data.currentIndex, 1)
  assert.equal(page.data.directoryOpen, false)
  assert.equal(players[0].destroyed, true)
  page.onSelectEntry({ currentTarget: { dataset: { categoryIndex: 3, index: 0 } } })
  assert.equal(page.data.categoryIndex, 2)
})

test('末项向左滑进入下一分类，普通滑动和最后分类不会跨越边界', () => {
  const { page, players, event } = setup()
  const start = () => page.onCardTouchStart({ touches: [{ clientX: 200, clientY: 200 }] })
  const end = (x, y) => page.onCardTouchEnd({ changedTouches: [{ clientX: x, clientY: y }] })
  page.data.currentIndex = 10
  start()
  page.onCardChange({ detail: { current: 11 } })
  end(100, 200)
  assert.equal(page.data.categoryIndex, 0)
  page.onToggleAudio(event('shen-yinmo'))
  start()
  end(100, 200)
  assert.equal(page.data.categoryIndex, 1)
  assert.equal(page.data.currentIndex, 0)
  assert.equal(players[0].destroyed, true)
  page.data.currentIndex = 5
  start()
  end(180, 100)
  assert.equal(page.data.categoryIndex, 1)
  start()
  end(100, 200)
  assert.equal(page.data.categoryIndex, 2)
  page.data.currentIndex = 2
  start()
  end(100, 200)
  assert.equal(page.data.categoryIndex, 2)
  assert.equal(page.data.currentIndex, 2)
})

test('首项向右滑进入上一分类末项，首个分类和普通滑动不越界', () => {
  const { page, players, event } = setup()
  const swipe = (x, y) => {
    page.onCardTouchStart({ touches: [{ clientX: 100, clientY: 200 }] })
    page.onCardTouchEnd({ changedTouches: [{ clientX: x, clientY: y }] })
  }
  swipe(200, 200)
  assert.equal(page.data.categoryIndex, 0)
  page.onSelectCategory(event('food'))
  page.onToggleAudio(event('xiuhuajin'))
  swipe(200, 200)
  assert.equal(page.data.categoryIndex, 1)
  assert.equal(page.data.currentIndex, 5)
  assert.equal(players[0].destroyed, true)
  page.data.currentIndex = 0
  swipe(200, 200)
  assert.equal(page.data.categoryIndex, 0)
  assert.equal(page.data.currentIndex, 11)
  page.data.currentIndex = 1
  swipe(200, 200)
  assert.equal(page.data.currentIndex, 1)
  assert.equal(page.data.categoryIndex, 0)
})

test('播放失败可重试，图片加载失败时保留文本', () => {
  const { page, players, toasts, event } = setup()
  page.onToggleAudio(event('nanxun'))
  players[0].callbacks.error()
  assert.equal(page.data.audioState, 'idle')
  assert.equal(toasts[0], '音频加载失败，请重试')
  page.onToggleAudio(event('nanxun'))
  assert.equal(players.length, 2)
  players[1].callbacks.ended()
  assert.equal(page.data.activeId, '')
  page.onImageError(event('nanxun'))
  assert.equal(page.data.failedImages.nanxun, true)
})

test('地图和条目图片支持查看大图，失效图片不可预览', () => {
  const { page, guide, previews, event } = setup()
  const markup = fs.readFileSync(path.join(root, 'pages/around-guide/index.wxml'), 'utf8')
  assert.doesNotMatch(markup, /点击图片可放大查看路线|NANXUN WALKING GUIDE/)
  assert.match(markup, /<view wx:else class="map-summary"[^>]*role="button"/)
  page.onPreviewGuide()
  assert.equal(previews[0].current, page.data.guideImage)
  page.onPreviewEntry(event('nanxun'))
  assert.equal(previews[1].current, guide.GUIDE_ITEMS[0].imageUrl)
  page.onImageError(event('nanxun'))
  page.onPreviewEntry(event('nanxun'))
  assert.equal(previews.length, 2)
})

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function read(file) {
  return fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
}

function loadTypeScript(file, globals = {}) {
  const exports = {}
  const source = read(file)
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  vm.runInNewContext(outputText, {
    exports,
    require: module => ({
      '../../utils/arrival-locations': locations,
      '../../utils/navigation-fade': navigationFade,
    })[module] || {},
    ...globals,
  }, { filename: file })
  return exports
}

const locations = loadTypeScript('utils/arrival-locations.ts')
const navigationFade = loadTypeScript('utils/navigation-fade.ts')

test('民宿介绍的位置入口打开门店地图，失败时仍可复制详细地址', () => {
  const markup = read('pages/inn-intro/index.wxml')
  let page
  let destination
  let toast
  let copiedAddress
  loadTypeScript('pages/inn-intro/index.ts', {
    Page: definition => { page = definition },
    wx: {
      openLocation: options => { destination = options },
      showToast: options => { toast = options },
      setClipboardData: options => { copiedAddress = options.data },
    },
  })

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

test('交通指引2的三个标注进入对应详情并打开各自的导航点', () => {
  const app = JSON.parse(read('app.json'))
  assert.ok(app.subpackages.some(item => item.root === 'packages/traffic-guide-2'
    && item.pages.includes('index') && item.pages.includes('inn')))
  assert.match(read('pages/home/index.wxml'), /url="\/packages\/traffic-guide-2\/index"[\s\S]*?交通指引2/)
  assert.match(read('packages/traffic-guide-2/index.wxml'), /class="map-image"[^>]*mode="widthFix"/)
  assert.match(read('packages/traffic-guide-2/inn.wxml'), /<arrival-location place="inn">\s*<image[^>]*inn-map-preview\.png[^>]*\/>\s*<\/arrival-location>[\s\S]*?class="photo-card"/)
  assert.match(read('components/arrival-location/index.wxml'), /class="destination-address"[\s\S]*?class="map-preview">\s*<slot \/>[\s\S]*?<button class="map-action" bindtap="onOpenMap"/)

  let overview
  let locationCard
  let opened
  loadTypeScript('packages/traffic-guide-2/index.ts', { Page: value => { overview = value } })
  loadTypeScript('components/arrival-location/index.ts', {
    Component: value => { locationCard = value },
    wx: { openLocation: options => { opened = options } },
  })
  assert.equal(overview.data.markers.length, 3)
  for (const { id, url } of overview.data.markers) {
    const [route, query] = url.slice(1).split('?')
    const markup = read(route + '.wxml')
    assert.match(markup, new RegExp('<arrival-location[^>]*place="' + id + '"'))
    if (query) {
      let detail
      loadTypeScript(route + '.ts', { Page: value => { detail = value } })
      const instance = { data: { ...detail.data }, setData(patch) { Object.assign(this.data, patch) } }
      detail.onLoad.call(instance, Object.fromEntries(new URLSearchParams(query)))
      assert.equal(instance.data.showArrivalLocation, true)
      detail.onLoad.call(instance, {})
      assert.equal(instance.data.showArrivalLocation, false)
    }
    locationCard.methods.onOpenMap.call({ data: { place: id } })
    assert.equal(opened.name, locations.ARRIVAL_LOCATIONS[id].name)
    assert.equal(opened.latitude, locations.ARRIVAL_LOCATIONS[id].latitude)
    assert.equal(opened.longitude, locations.ARRIVAL_LOCATIONS[id].longitude)
  }
})

test('民宿位置页的返回按钮适用于从概览进入和直接打开详情', () => {
  let page
  let pages = [{}, {}]
  const navigations = []
  loadTypeScript('packages/traffic-guide-2/inn.ts', {
    Page: value => { page = value },
    getCurrentPages: () => pages,
    wx: {
      navigateBack: ({ delta }) => navigations.push(delta),
      redirectTo: ({ url }) => navigations.push(url),
    },
  })
  const markup = read('packages/traffic-guide-2/inn.wxml')
  assert.match(markup, /class="navigation-back"[^>]*bindtap="onBackTap"/)
  assert.doesNotMatch(markup, /点图可放大/)
  page.onBackTap()
  pages = [{}]
  page.onBackTap()
  assert.deepEqual(navigations, [1, '/packages/traffic-guide-2/index'])
})

test('民宿位置页导航栏随下滑变为暖米白，回到顶部时恢复', () => {
  let page
  loadTypeScript('packages/traffic-guide-2/inn.ts', { Page: value => { page = value } })
  const updates = []
  const instance = {
    data: { ...page.data },
    setData(patch) {
      Object.assign(this.data, patch)
      updates.push(patch.navigationBackgroundOpacity)
    },
  }
  for (const scrollTop of [0, 16, 32, 64, 150, 32, 0, -8]) {
    page.onPageScroll.call(instance, { scrollTop })
  }
  assert.deepEqual(updates, [0.25, 0.5, 1, 0.5, 0])
  assert.match(read('packages/traffic-guide-2/inn.wxml'), /class="qx-scroll-navigation-background" style="opacity: \{\{navigationBackgroundOpacity\}\};"/)
})

test('民宿周边地图静态展示，实拍图支持全屏缩放和拖动', () => {
  let page
  loadTypeScript('packages/traffic-guide-2/inn.ts', { Page: value => { page = value } })
  const instance = { data: { ...page.data }, setData(patch) { Object.assign(this.data, patch) } }
  const markup = read('packages/traffic-guide-2/inn.wxml')
  const mapImage = markup.match(/<image class="inn-map-preview"[^>]*\/>/)?.[0]
  assert.ok(mapImage)
  assert.doesNotMatch(mapImage, /tap=|aria-role="button"/)
  assert.match(markup, /class="photo-frame" bindtap="onPreviewPhoto"/)
  assert.match(markup, /<movable-area[^>]*scale-area="\{\{true\}\}"/)
  assert.match(markup, /<movable-view[^>]*direction="all"[^>]*scale="\{\{true\}\}"/)

  page.onPreviewPhoto.call(instance, { currentTarget: { dataset: { index: 1 } } })
  assert.equal(instance.data.preview, instance.data.photos[1])
  page.onClosePreview.call(instance)
  assert.equal(instance.data.preview, null)
})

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
    require: module => {
      if (module === '../config') return config
      if (module === './tour-routes') return tourRoutes
      if (module === './tour-landmarks') return tourLandmarks
      return ({
        '../../utils/arrival-locations': locations,
        '../../config': config,
        '../../utils/navigation-fade': navigationFade,
      })[module] || {}
    },
    ...globals,
  }, { filename: file })
  return exports
}

const config = loadTypeScript('config.ts')
const previews = []
const locations = loadTypeScript('utils/arrival-locations.ts', { wx: { previewImage: options => previews.push(options) } })
const navigationFade = loadTypeScript('utils/navigation-fade.ts')
const tourRoutes = loadTypeScript('packages/traffic-guide-2/tour-routes.ts')
const tourLandmarks = loadTypeScript('packages/traffic-guide-2/tour-landmarks.ts')

test('交通总览与到店位置均可预览周边游玩和乘船路线使用的导览图', () => {
  let overview, card
  loadTypeScript('packages/traffic-guide-2/index.ts', { Page: value => { overview = value } })
  loadTypeScript('components/arrival-location/index.ts', { Component: value => { card = value } })
  overview.previewGuideMap()
  card.methods.previewGuideMap()
  assert.equal(previews.length, 2)
  for (const preview of previews) {
    assert.equal(preview.current, config.NANXUN_GUIDE_IMAGE)
    assert.deepEqual(Array.from(preview.urls), [config.NANXUN_GUIDE_IMAGE])
  }
  assert.match(read('pages/around-guide/index.ts'), /guideImage: NANXUN_GUIDE_IMAGE/)
  assert.match(read('packages/boat-guide/index.ts'), /routeMap: NANXUN_GUIDE_IMAGE/)
})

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

test('首页仅保留新版交通指引，原生地图的三个标记打开对应详情', () => {
  const app = JSON.parse(read('app.json'))
  assert.ok(app.subpackages.some(item => item.root === 'packages/traffic-guide-2'
    && item.pages.includes('index') && item.pages.includes('inn')))
  assert.ok(!app.pages.includes('pages/traffic-guide/index'))
  const home = read('pages/home/index.wxml')
  assert.match(home, /url="\/packages\/traffic-guide-2\/index"[^>]*>[\s\S]*?<text>交通指引<\/text>\s*<\/navigator>/)
  assert.equal(home.match(/<text>交通指引<\/text>/g)?.length, 1)
  assert.doesNotMatch(home, /交通指引2|data-type="traffic"/)
  assert.equal(JSON.parse(read('packages/traffic-guide-2/index.json')).navigationBarTitleText, '交通指引')
  const overviewMarkup = read('packages/traffic-guide-2/index.wxml')
  assert.match(overviewMarkup, /<map id="tour-map"[^>]*markers="{{markers}}"[^>]*polyline="{{tourRoutes}}"/)
  assert.match(overviewMarkup, /bindmarkertap="onDestinationTap" bindcallouttap="onDestinationTap"/)
  assert.match(overviewMarkup, /<cover-view[^>]*bindtap="onResetOverview"[^>]*>回到总览<\/cover-view>/)
  assert.doesNotMatch(overviewMarkup, /\bsubkey=/)
  assert.match(read('packages/traffic-guide-2/inn.wxml'), /<arrival-location place="inn" \/>[\s\S]*?class="photo-card"/)
  const cardMarkup = read('components/arrival-location/index.wxml')
  const map = cardMarkup.match(/<map\s[^>]*\/>/)?.[0]
  assert.ok(map)
  assert.match(map, /latitude="\{\{locations\[place\]\.latitude\}\}"[^>]*longitude="\{\{locations\[place\]\.longitude\}\}"[^>]*markers="\{\{markers\}\}"/)
  assert.match(map, /scale="18" enable-scroll="{{true}}" enable-zoom="{{true}}"/)
  assert.doesNotMatch(map, /\bsubkey=|\blayer-style=/)
  assert.match(cardMarkup, /class="destination-address"[\s\S]*?class="map-preview">\s*<map[\s\S]*?<button class="map-action" bindtap="onOpenMap"/)

  let overview
  let locationCard
  let opened
  let visiblePoints
  const overviewFits = []
  const openedDetails = []
  loadTypeScript('packages/traffic-guide-2/index.ts', {
    Page: value => { overview = value },
    wx: {
      navigateTo: ({ url }) => { openedDetails.push(url) },
      createMapContext: id => {
        assert.equal(id, 'tour-map')
        return { includePoints: options => {
          visiblePoints = options.points
          overviewFits.push(options)
        } }
      },
    },
  })
  overview.onReady()
  overview.onResetOverview()
  assert.equal(overviewFits.length, 2)
  assert.deepEqual(overviewFits[1], overviewFits[0])
  loadTypeScript('components/arrival-location/index.ts', {
    Component: value => { locationCard = value },
    wx: { openLocation: options => { opened = options } },
  })
  const landmarkMarkers = overview.data.markers.slice(3)
  assert.equal(landmarkMarkers.length, 18)
  assert.equal(new Set(overview.data.markers.map(marker => marker.id)).size, overview.data.markers.length)
  assert.ok(landmarkMarkers.some(marker => marker.callout.content === '小莲庄'))
  assert.ok(landmarkMarkers.some(marker => marker.callout.content === '百间楼'))
  assert.deepEqual(Array.from(overview.data.tourRoutes, route => route.name), ['步行游览', '乘船路线'])
  for (const route of overview.data.tourRoutes) {
    assert.ok(route.dottedLine && route.points.length > 2)
    assert.ok(route.points.every(point => visiblePoints.includes(point)))
  }

  const details = [
    ['inn', '/packages/traffic-guide-2/inn', '民宿位置'],
    ['parking', '/packages/parking-guide/index?from=traffic-guide-2', '停车场'],
    ['boarding', '/packages/boat-guide/index?from=traffic-guide-2', '乘船位置'],
  ]
  for (const [index, [place, url, label]] of details.entries()) {
    const overviewMarker = overview.data.markers[index]
    assert.equal(overviewMarker.callout.content, label)
    assert.ok(visiblePoints.some(point => point.latitude === overviewMarker.latitude && point.longitude === overviewMarker.longitude))
    overview.onDestinationTap({ detail: { markerId: overviewMarker.id } })
    assert.equal(openedDetails.at(-1), url)
    const [route] = url.slice(1).split('?')
    const markup = read(route + '.wxml')
    assert.match(markup, new RegExp('<arrival-location[^>]*place="' + place + '"'))
    const instance = { data: { place }, setData(patch) { Object.assign(this.data, patch) } }
    locationCard.observers.place.call(instance, place)
    locationCard.methods.onOpenMap.call(instance)
    assert.equal(opened.name, locations.ARRIVAL_LOCATIONS[place].name)
    assert.equal(overviewMarker.latitude, opened.latitude)
    assert.equal(overviewMarker.longitude, opened.longitude)
    const [marker] = instance.data.markers
    assert.equal(marker.latitude, opened.latitude)
    assert.equal(marker.longitude, opened.longitude)
    assert.ok(fs.existsSync(path.join(__dirname, '..', marker.iconPath.slice(1))))
  }
  for (const marker of landmarkMarkers) {
    assert.ok(visiblePoints.some(point => point.latitude === marker.latitude && point.longitude === marker.longitude))
    overview.onDestinationTap({ detail: { markerId: marker.id } })
  }
  assert.equal(openedDetails.length, 3)
})

test('交通地图在用户请求定位后显示位置，并移到返回的 GCJ-02 坐标', () => {
  let page
  let request
  let movedTo
  loadTypeScript('packages/traffic-guide-2/index.ts', {
    Page: value => {
      page = value
      page.setData = (patch, callback) => {
        Object.assign(page.data, patch)
        callback?.()
      }
    },
    wx: {
      getLocation: options => {
        assert.equal(request, undefined)
        request = options
      },
      createMapContext: () => ({
        moveToLocation: coordinates => { movedTo = coordinates },
      }),
    },
  })
  assert.equal(page.data.showLocation, false)
  page.onLocateMe()
  page.onLocateMe()
  assert.equal(request.type, 'gcj02')
  assert.equal(page.data.locating, true)
  request.success({ latitude: 30.88, longitude: 120.43 })
  request.complete()
  assert.equal(page.data.showLocation, true)
  assert.equal(page.data.locating, false)
  assert.equal(movedTo.latitude, 30.88)
  assert.equal(movedTo.longitude, 120.43)
})

test('坐船和停车详情从首页进入时先展示位置卡及对应地址', () => {
  const home = read('pages/home/index.wxml')

  for (const [route, place, address] of [
    ['packages/boat-guide/index', 'boarding', '南浔区百间楼河西10号'],
    ['packages/parking-guide/index', 'parking', '南浔区宝善街68号'],
  ]) {
    assert.ok(home.includes(`url="/${route}"`))
    const markup = read(route + '.wxml')
    assert.match(markup, new RegExp(`<view class="(?:boat|parking)-guide">\\s*<arrival-location place="${place}" />[\\s\\S]*?class="walk-card"`))
    assert.equal(locations.ARRIVAL_LOCATIONS[place].address, address)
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

test('民宿实拍图支持全屏缩放和拖动', () => {
  let page
  loadTypeScript('packages/traffic-guide-2/inn.ts', { Page: value => { page = value } })
  const instance = { data: { ...page.data }, setData(patch) { Object.assign(this.data, patch) } }
  const markup = read('packages/traffic-guide-2/inn.wxml')
  assert.match(markup, /class="photo-frame" bindtap="onPreviewPhoto"/)
  assert.match(markup, /<movable-area[^>]*scale-area="\{\{true\}\}"/)
  assert.match(markup, /<movable-view[^>]*direction="all"[^>]*scale="\{\{true\}\}"/)

  page.onPreviewPhoto.call(instance, { currentTarget: { dataset: { index: 1 } } })
  assert.equal(instance.data.preview, instance.data.photos[1])
  page.onClosePreview.call(instance)
  assert.equal(instance.data.preview, null)
})

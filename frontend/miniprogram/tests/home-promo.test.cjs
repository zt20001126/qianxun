const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

test('宣传片封面按原图比例完整显示在卡片内', () => {
  const markup = fs.readFileSync(path.join(__dirname, '../pages/home/index.wxml'), 'utf8')
  const styles = fs.readFileSync(path.join(__dirname, '../pages/home/index.wxss'), 'utf8')
  assert.match(markup, /<view wx:else class="promo-cover"[^>]*role="button"/)
  assert.match(markup, /class="promo-image"[^>]*mode="widthFix"/)
  assert.match(styles, /\.promo-image\s*\{[^}]*display:\s*block;[^}]*width:\s*100%;/)
})

test('宣传片按需播放，离开和加载失败后恢复封面', () => {
  const source = fs.readFileSync(path.join(__dirname, '../pages/home/index.ts'), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  let page
  let message
  vm.runInNewContext(code, {
    exports: {},
    require: id => id === '../../config' ? { PAGE_PHOTOS: {}, PROMO_VIDEO_URL: 'https://example.test/video.mp4' } : {},
    Page: definition => { page = definition },
    wx: { showToast: options => { message = options.title } },
  })
  page.setData = patch => Object.assign(page.data, patch)
  assert.equal(page.data.promoPlaying, false)
  page.onPromoPlay()
  assert.equal(page.data.promoPlaying, true)
  page.onHide()
  assert.equal(page.data.promoPlaying, false)
  page.onPromoPlay()
  page.onPromoError()
  assert.equal(page.data.promoPlaying, false)
  assert.equal(message, '视频加载失败，请稍后重试')
})

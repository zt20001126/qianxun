const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { packOptions } = require('../project.config.json')

test('小程序本地图片和音频合计不超过 200 KiB', () => {
  const root = path.resolve(__dirname, '..')
  const ignored = new Set(packOptions.ignore.filter(item => item.type === 'file').map(item => item.value))
  // 包含分包和 SVG，按源文件大小保守估算，不依赖开发者工具自动剔除未引用文件。
  function mediaBytes(dir) {
    let total = 0
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name)
      if (item.isDirectory()) {
        if (item.name !== 'node_modules') total += mediaBytes(file)
      } else if (/\.(png|jpe?g|svg|gif|webp|bmp|mp3|wav|aac|m4a|ogg|flac)$/i.test(item.name)) {
        const relative = path.relative(root, file).split(path.sep).join('/')
        if (!ignored.has(relative)) total += fs.statSync(file).size
      }
    }
    return total
  }
  const bytes = mediaBytes(root)
  assert.ok(bytes <= 200 * 1024, `图片和音频合计 ${bytes} 字节，超过 200 KiB`)
})

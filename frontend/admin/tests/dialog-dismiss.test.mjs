import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'vue/compiler-sfc'

// 检查每个表单弹窗的遮罩和面板，保留只读详情的快捷关闭方式。
test('后台录入弹窗不会因点击遮罩或按 Esc 关闭', () => {
  const violations = []
  let checked = 0
  function inspect(node, file) {
    if (node.tag === 'div' && node.props.some(p => p.value?.content.endsWith('-backdrop'))) {
      const panel = node.children.find(child => child.props?.some(p => p.value?.content === 'dialog'))
      if (panel && /<(input|textarea|select)\b/.test(panel.loc.source)) {
        checked++
        for (const element of [node, panel]) {
          for (const prop of element.props) {
            if (/^@(click\.self|key(?:down|up)\.esc)/.test(prop.loc.source)) {
              violations.push(`${file}:${prop.loc.start.line} ${prop.loc.source}`)
            }
          }
        }
      }
    }
    for (const child of node.children ?? []) inspect(child, file)
  }
  const root = new URL('../src/', import.meta.url)
  for (const file of globSync('**/*.vue', { cwd: root })) {
    const { descriptor } = parse(readFileSync(new URL(file, root), 'utf8'))
    if (descriptor.template) inspect(descriptor.template.ast, file)
  }
  assert.ok(checked >= 14, `仅识别到 ${checked} 个录入弹窗`)
  assert.deepEqual(violations, [])
})

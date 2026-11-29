/** 页面顶部的导航栏在前 64px 滚动距离内完成过渡。 */
const FADE_DISTANCE = 64
const NATIVE_COLOR_STEPS = 16
const DEFAULT_COLOR = [250, 247, 242]
const WARM_COLOR = [251, 245, 239]
const SCROLLED_COLOR = [245, 229, 214]

type PageScroll = { scrollTop: number }
type CustomNavigationPage = {
  data: { navigationBackgroundOpacity: number }
  setData(data: { navigationBackgroundOpacity: number }): void
}

function scrollProgress(scrollTop: number) {
  return Math.min(1, Math.max(0, scrollTop / FADE_DISTANCE))
}

/** 自定义导航栏只渐变背景层，保留标题和返回按钮的对比度。 */
export function fadeCustomNavigation(this: CustomNavigationPage, { scrollTop }: PageScroll) {
  const navigationBackgroundOpacity = Math.round(scrollProgress(scrollTop) * 100) / 100
  if (navigationBackgroundOpacity !== this.data.navigationBackgroundOpacity) {
    this.setData({ navigationBackgroundOpacity })
  }
}

function createNativeFade(startColor: number[]) {
  const previousSteps = new WeakMap<object, number>()

  return function (this: object, { scrollTop }: PageScroll) {
    const step = Math.round(scrollProgress(scrollTop) * NATIVE_COLOR_STEPS)
    if (step === (previousSteps.get(this) ?? 0)) return

    // 原生导航栏仅接受纯色，按滚动进度插值并跳过同一档颜色。
    const backgroundColor = '#' + startColor.map((channel, index) =>
      Math.round(channel + (SCROLLED_COLOR[index] - channel) * step / NATIVE_COLOR_STEPS)
        .toString(16).padStart(2, '0')
    ).join('')
    previousSteps.set(this, step)
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor })
  }
}

/** 使用 app.json 默认底色的原生导航栏。 */
export const fadeNativeNavigation = createNativeFade(DEFAULT_COLOR)

/** 暖米白订单和支付页从各自配置的底色开始过渡。 */
export const fadeWarmNativeNavigation = createNativeFade(WARM_COLOR)

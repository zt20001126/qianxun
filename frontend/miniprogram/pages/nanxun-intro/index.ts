/** 古镇介绍页沿用小程序的原生导航栏过渡。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'

Page({
  onPageScroll: fadeNativeNavigation,
})

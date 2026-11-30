/** 古镇介绍页沿用小程序的原生导航栏过渡。 */
import { PAGE_PHOTOS } from '../../config'
import { fadeNativeNavigation } from '../../utils/navigation-fade'

Page({
  data: {
    baijianlouHero: PAGE_PHOTOS.baijianlouHero,
  },
  onPageScroll: fadeNativeNavigation,
})

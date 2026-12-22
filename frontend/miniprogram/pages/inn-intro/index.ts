/** 展示芊浔民宿的公共庭院与入住服务。 */
import { PAGE_PHOTOS } from '../../config'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { innShare } from '../../utils/share'

Page({
  ...innShare,
  data: {
    innIntroEntrance: PAGE_PHOTOS.innIntroEntrance,
    innIntroCourtyard: PAGE_PHOTOS.innIntroCourtyard,
  },
  onPageScroll: fadeNativeNavigation,
})

/** 小程序后端 HTTPS 地址。 */
export const API_BASE_URL = 'https://qianxunadmin.site'
// export const API_BASE_URL = 'http://192.168.1.4:8080'
export const DEFAULT_AVATAR_PATH = '/assets/member-default-avatar.jpg'
/** 小程序统一展示的民宿地址。 */
export const STORE_ADDRESS = '南浔古镇宝善街167号'
/** 店铺联系电话，用于不可自助退款时联系商家。 */
export const STORE_CONTACT_PHONE = '18557531002'
/** 店铺联系电话的页面展示格式。 */
export const STORE_CONTACT_PHONE_LABEL = '185-5753 1002'
/** 公开导览素材统一从 COS 加载，文件名包含内容版本。 */
export const GUIDE_IMAGE_BASE_URL = 'https://qianxun-1536638067.cos.ap-shanghai.myqcloud.com/miniprogram/guides/'
export const NANXUN_GUIDE_IMAGE = GUIDE_IMAGE_BASE_URL + 'nanxun-guide-map-02fcaaace4793b8f.webp'
/** 首页宣传视频，点击封面后按需加载。 */
export const PROMO_VIDEO_URL = 'https://qianxun-1536638067.cos.ap-shanghai.myqcloud.com/miniprogram/videos/qianxun-promo-f2fd8e584adf1987.mp4'

/** 页面共用的实拍图和装饰图地址，文件名随图片内容更新。 */
export const PAGE_PHOTOS = {
  baijianlouHero: GUIDE_IMAGE_BASE_URL + 'login-baijianlou-hero-575aa49e1d4ba0ee.jpg',
  loginCardWaterTown: GUIDE_IMAGE_BASE_URL + 'login-card-water-town-c59d887bdae16e08.png',
  roomsDecoration: GUIDE_IMAGE_BASE_URL + 'decoration-baijianlou-houses-3ad57fb56ae0f344.jpg',
  innIntroEntrance: GUIDE_IMAGE_BASE_URL + 'entrance-0dcc7e54a89c096a.jpg',
  innIntroCourtyard: GUIDE_IMAGE_BASE_URL + 'courtyard-045bac43c4dc3372.jpg',
  promoCover: GUIDE_IMAGE_BASE_URL + 'promo-cover-333be04555db7d4c.jpg',
  profileFooter: GUIDE_IMAGE_BASE_URL + 'header-bg-2ca1b39f6d6bf076.jpg',
  mallScene: GUIDE_IMAGE_BASE_URL + 'mall-guanghui-bridge-d2efa4efafc340e9.jpg',
  memberScene: GUIDE_IMAGE_BASE_URL + 'member-xiaolianzhuang-5a303cff32bccc9b.jpg',
  myScene: GUIDE_IMAGE_BASE_URL + 'my-baijianlou-dusk-d83b2dd0a599b73e.jpg',
  memberCard: GUIDE_IMAGE_BASE_URL + 'member-card-bg-6b64597a9d4e6609.jpg',
  innLane: GUIDE_IMAGE_BASE_URL + 'inn-lane-edited-639b18bd5edfca9e.jpg',
  innEntrance: GUIDE_IMAGE_BASE_URL + 'inn-entrance-41a24a2c6466895e.jpg',
} as const

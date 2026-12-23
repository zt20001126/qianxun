import { NANXUN_GUIDE_IMAGE } from '../config'

/** 交通总览和到店位置共用整张导览图，保留原生地图导航。 */
export function previewGuideMap() {
  wx.previewImage({
    current: NANXUN_GUIDE_IMAGE,
    urls: [NANXUN_GUIDE_IMAGE],
    fail: () => wx.showToast({ title: '导览图打开失败，请重试', icon: 'none' }),
  })
}

/** 携程门店地图提供的民宿 GCJ-02 点位。 */
export const INN_LOCATION = {
  name: '芊浔民舍（百间楼店）',
  address: '南浔区宝善街167-3',
  latitude: 30.881642,
  longitude: 120.429176,
}

/** 以民宿为基准，按导览素材的高德标注相对位置换算停车与上船点。 */
export const ARRIVAL_LOCATIONS = {
  inn: INN_LOCATION,
  parking: {
    name: '推荐停车场',
    address: '南浔区宝善街68号',
    latitude: 30.881114,
    longitude: 120.428589,
  },
  boarding: {
    name: '乘船位置',
    address: '南浔区百间楼河西10号',
    latitude: 30.882072,
    longitude: 120.429653,
  },
} as const

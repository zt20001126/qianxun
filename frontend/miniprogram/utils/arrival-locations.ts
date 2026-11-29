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
    address: '南浔古镇宝善街附近，OT酒吧旁',
    latitude: 30.881114,
    longitude: 120.428589,
  },
  boarding: {
    name: '乘船位置',
    address: '南浔古镇花满楼左侧上船处',
    latitude: 30.882072,
    longitude: 120.429653,
  },
} as const

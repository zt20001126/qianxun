/** 仅由公开页面主动接入，邀请页单独处理邀请码。 */
import { PAGE_PHOTOS } from '../config'
import { getInvitationCode } from '../services/invitation'
import type { AppRoomDetail } from '../types/room'
import { consumePendingInvitation, isInvitationCode, savePendingInvitation } from './invitation'
import { getValidToken } from './session'

// 使用首页原图生成好友卡片和朋友圈方图，不改变首页的裁剪方式。
const hero = PAGE_PHOTOS.baijianlouHero
const cardCover = hero + '?imageMogr2/thumbnail/750x600^/gravity/center/crop/750x600'
const timelineCover = hero + '?imageMogr2/thumbnail/600x600^/gravity/center/crop/600x600'

/** 朋友圈只能打开当前邀请页，通过查询参数把标识交给正式小程序。 */
export function invitationTimeline(code: string) {
  return { title: '好友邀你来芊浔民宿｜枕水而居，诗意南浔', imageUrl: timelineCover, query: `code=${code}` }
}

const detailPath = '/pages/room-detail/index'
// 只接收下方注册的公开页面，独立邀请页的 code 仍由原入口处理。
const publicPaths = new Set([detailPath])
let preview = false
let current: { token: string; code: string; pending: Promise<string> } | undefined

/** 按当前会话合并预取与分享请求，失效、换号或请求失败时退回普通分享。 */
export function prepareShareCode(): string | Promise<string> {
  if (preview) return ''
  const token = getValidToken()
  if (!token) {
    current = undefined
    return ''
  }
  if (current?.token === token) return current.code || current.pending
  const pending = getInvitationCode(false)
    .then(result => isInvitationCode(result.invite_code) ? result.invite_code : '')
    .catch(() => '')
    .then(code => {
      if (current?.pending !== pending) return ''
      if (!code || getValidToken() !== token) {
        current = undefined
        return ''
      }
      current.code = code
      return code
    })
  current = { token, code: '', pending }
  return pending
}

/** 冷启动和热启动统一接收邀请，单页预览不读写会话，游客留在原页面。 */
export function handlePublicShare(entry: WechatMiniprogram.App.LaunchShowOption) {
  preview = entry.scene === 1154
  if (preview || !entry.path) return
  const path = '/' + entry.path.replace(/^\//, '')
  if (!publicPaths.has(path)) return
  const code = entry.query?.invite_code
  if (isInvitationCode(code)) {
    savePendingInvitation(code)
    void consumePendingInvitation()
  }
  void prepareShareCode()
}

/** 只拼接本人邀请码。微信等待异步结果超时时仍可使用不含标识的原始卡片。 */
function withInvitation<T>(build: (code: string) => T) {
  const code = prepareShareCode()
  if (typeof code === 'string') return build(code)
  return { ...build(''), promise: code.then(build) }
}

function shareQuery(code: string, query = '') {
  return code ? (query ? query + '&' : '') + 'invite_code=' + code : query
}

/** 好友与朋友圈共用页面配置，不转发访问者原有的入口参数。 */
function publicPage(path: string, title: string, cover?: string) {
  publicPaths.add(path)
  return {
    onShareAppMessage() {
      return withInvitation(code => ({
        title, imageUrl: cover || cardCover, path: code ? path + '?' + shareQuery(code) : path,
      }))
    },
    onShareTimeline() {
      return withInvitation(code => ({ title, imageUrl: cover || timelineCover, query: shareQuery(code) }))
    },
  }
}

export const homeShare = publicPage('/pages/home/index', '芊浔民宿｜枕水而居，诗意南浔')
export const roomsShare = publicPage('/pages/rooms/index', '芊浔民宿｜查看可订客房', PAGE_PHOTOS.roomsDecoration)
export const innShare = publicPage('/pages/inn-intro/index', '走进芊浔民宿｜南浔古镇宝善街的小院', PAGE_PHOTOS.innIntroEntrance)
export const guideShare = publicPage('/pages/around-guide/index', '芊浔民宿｜南浔古镇游玩攻略')
export const stayShare = publicPage('/pages/nanxun-intro/index', '芊浔民宿｜入住指南')
export const trafficShare = publicPage('/packages/traffic-guide-2/index', '芊浔民宿｜南浔古镇交通指引')
export const locationShare = publicPage('/packages/traffic-guide-2/inn', '芊浔民宿｜民宿位置与到店指引', PAGE_PHOTOS.innEntrance)
export const boatShare = publicPage('/packages/boat-guide/index', '芊浔民宿｜南浔古镇坐船路线')
export const parkingShare = publicPage('/packages/parking-guide/index', '芊浔民宿｜停车场与步行路线')

interface RoomPage {
  roomId: number
  data: { room: AppRoomDetail | null }
}

/** 分享时取房名和首图，保留房间编号，接收方重新查询日期和报价。 */
function roomCard({ roomId, data: { room } }: RoomPage) {
  return {
    title: room?.name ? `芊浔民宿｜${room.name}` : '芊浔民宿｜客房详情',
    imageUrl: room?.images[0] || PAGE_PHOTOS.roomsDecoration,
    query: `id=${roomId}`,
  }
}

export const roomDetailShare = {
  onShareAppMessage(this: RoomPage) {
    if (!this.roomId) return roomsShare.onShareAppMessage()
    const { title, imageUrl, query } = roomCard(this)
    return withInvitation(code => ({ title, imageUrl, path: detailPath + '?' + shareQuery(code, query) }))
  },
  onShareTimeline(this: RoomPage) {
    const card = roomCard(this)
    return withInvitation(code => ({ ...card, query: shareQuery(code, card.query) }))
  },
}

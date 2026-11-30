/** M01/M02 会员中心资料与消费订单接口。 */
import { request } from './request'
import type { AppOrderPage } from '../types/booking'
import type { AppMember } from '../types/member'

/** 统一会员资料与积分规则中的等级名称。 */
export function normalizeTierName(name: string): string {
  return name.replace(/会员/g, '').replace(/卡/g, '').trim()
}

/** 根据等级选择已确认的本地图标。 */
export function getMemberTierIcon(name: string): string {
  switch (normalizeTierName(name)) {
    case '普通': return '/assets/profile/member-normal.svg'
    case '银': return '/assets/profile/member-silver.svg'
    case '金': return '/assets/profile/member-gold.svg'
    case '钻石': return '/assets/profile/member-diamond.svg'
    default: return ''
  }
}

export function getMyMember(): Promise<AppMember> {
  return request<AppMember>({ url: '/api/app/members/me' })
}

export function listMyMemberOrders(page = 1, size = 20): Promise<AppOrderPage> {
  return request<AppOrderPage>({ url: `/api/app/members/me/orders?page=${page}&size=${size}` })
}

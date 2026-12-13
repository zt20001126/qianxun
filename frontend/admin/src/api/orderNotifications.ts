import { http } from './http'
import type { ApiResponse } from '../types/api'

/** 已支付的新订单提醒。 */
export interface OrderNotification {
  sequence: string
  type: 'STAY' | 'MALL_ONLINE' | 'MALL_OFFLINE'
  order_id: string
  occurred_at: string
}

/** 后端实例和事件游标。 */
export interface OrderNotificationPage {
  instance_id: string
  next_after: string
  events: OrderNotification[]
  has_more: boolean
  gap: boolean
}

/** 使用管理员身份读取新订单事件。 */
export async function getOrderNotifications(instanceId?: string, after?: string): Promise<OrderNotificationPage> {
  const response = await http.get<ApiResponse<OrderNotificationPage>>('/api/admin/order-notifications', {
    params: instanceId === undefined ? {} : { instance_id: instanceId, after },
  })
  return response.data.data
}

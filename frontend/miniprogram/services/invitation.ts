import { request } from './request'
import type { InvitationCode, InvitationPage } from '../types/invitation'

/** 独立邀请页沿用登录校验，公开页面可静默获取本人的邀请码。 */
export function getInvitationCode(redirectOnUnauthorized = true): Promise<InvitationCode> {
  return request<InvitationCode>({ url: '/api/app/invitations/share-code', method: 'POST', redirectOnUnauthorized })
}

export function getInvitations(page: number): Promise<InvitationPage> {
  return request<InvitationPage>({ url: '/api/app/invitations', data: { page, size: 20 } })
}

import { request } from './request'

export const MAX_FEEDBACK_LENGTH = 1000

/** 提交反馈正文，会员身份由统一请求封装中的登录令牌提供。 */
export function submitFeedback(content: string): Promise<void> {
  return request<void>({
    url: '/api/app/feedback',
    method: 'POST',
    data: { content },
  })
}

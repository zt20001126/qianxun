import { enterInvitation } from '../../utils/invitation'

Page({
  onLoad(options: Record<string, string | undefined>) {
    enterInvitation(options.code || '')
  },
})

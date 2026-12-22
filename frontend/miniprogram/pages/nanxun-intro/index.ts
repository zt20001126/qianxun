/** 入住指南展示民宿服务时间，并提供复制密码和拨号操作。 */
import { callBusinessPhone } from '../../utils/business-contact'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { stayShare } from '../../utils/share'

const VOICE_EXAMPLES = [
  { id: 'open-curtains', action: '打开窗帘', command: '小度小度，打开窗帘' },
  { id: 'turn-on-lights', action: '打开灯光', command: '小度小度，打开灯光' },
  { id: 'turn-off-all-lights', action: '关闭所有灯光', command: '小度小度，关闭所有灯光' },
  { id: 'turn-on-tv', action: '打开电视', command: '小度小度，打开电视' },
]

type VoiceState = 'idle' | 'loading' | 'playing' | 'paused'

Page({
  ...stayShare,
  voicePlayer: null as WechatMiniprogram.InnerAudioContext | null,
  data: {
    checkInTime: '14:00',
    checkOutTime: '12:00',
    breakfastEndTime: '09:00',
    wifiPassword: '88888888',
    voiceExamples: VOICE_EXAMPLES,
    activeVoiceId: '',
    voiceState: 'idle' as VoiceState,
  },
  onPageScroll: fadeNativeNavigation,

  /** 复制页面展示的客房 Wi-Fi 密码。 */
  onCopyPassword() {
    wx.setClipboardData({
      data: this.data.wifiPassword,
      fail() {
        wx.showToast({ title: '复制失败，请手动输入密码', icon: 'none' })
      },
    })
  },

  /** 同一时间只播放一条口令，点击当前示例可暂停或继续。 */
  onVoiceTap(event: WechatMiniprogram.TouchEvent) {
    const example = VOICE_EXAMPLES.find(item => item.id === event.currentTarget.dataset.id)
    if (!example) return

    if (this.voicePlayer && this.data.activeVoiceId === example.id) {
      if (this.data.voiceState === 'playing') this.voicePlayer.pause()
      else if (this.data.voiceState === 'paused') this.voicePlayer.play()
      return
    }

    this.releaseVoicePlayer()
    try {
      // 从代码包读取短音频，在微信用户目录生成可播放的本地文件。
      const files = wx.getFileSystemManager()
      const fileName = `${example.id}.mp3`
      const localPath = `${wx.env.USER_DATA_PATH}/stay-guide-${fileName}`
      files.writeFileSync(localPath, files.readFileSync(`assets/stay-guide/${fileName}`))

      const player = wx.createInnerAudioContext()
      this.voicePlayer = player
      this.setData({ activeVoiceId: example.id, voiceState: 'loading' })
      player.onPlay(() => {
        if (this.voicePlayer === player) this.setData({ voiceState: 'playing' })
      })
      player.onPause(() => {
        if (this.voicePlayer === player) this.setData({ voiceState: 'paused' })
      })
      player.onEnded(() => {
        if (this.voicePlayer === player) this.releaseVoicePlayer()
      })
      player.onError(() => {
        if (this.voicePlayer === player) this.showVoiceError()
      })
      player.src = localPath
      player.play()
    } catch {
      this.showVoiceError()
    }
  },

  /** 先解除当前播放器引用，防止旧回调改动新口令的状态。 */
  releaseVoicePlayer() {
    const player = this.voicePlayer
    this.voicePlayer = null
    player?.destroy()
    if (this.data.activeVoiceId) this.setData({ activeVoiceId: '', voiceState: 'idle' })
  },

  /** 播放失败时复位按钮，允许用户重试。 */
  showVoiceError() {
    this.releaseVoicePlayer()
    wx.showToast({ title: '语音播放失败，请重试', icon: 'none' })
  },

  onHide() {
    this.releaseVoicePlayer()
  },

  onUnload() {
    this.releaseVoicePlayer()
  },

  /** 使用民宿统一联系电话发起拨号。 */
  onContactTap: callBusinessPhone,
})

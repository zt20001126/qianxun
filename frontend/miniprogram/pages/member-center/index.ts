/** 会员中心：展示会员等级、积分数据、积分入口与等级规则。 */
import { PAGE_PHOTOS } from '../../config'
import { fadeCustomNavigation } from '../../utils/navigation-fade'
import { getMemberTierIcon, getMyMember, normalizeTierName } from '../../services/member'
import { getPointsRules } from '../../services/points'
import type { AppMember, PointsLevelRule, PointsRules } from '../../types/member'
import { getValidToken } from '../../utils/session'

interface TierDisplay extends PointsLevelRule {
  min_points: number
  matrix_name: string
  member_name: string
  range_label: string
  modal_range_label: string
  is_current: boolean
  icon: string
}

interface MemberCenterData {
  member: AppMember | null
  rules: PointsRules | null
  tierRows: TierDisplay[]
  loading: boolean
  errorMessage: string
  growthPointsDisplay: string
  availablePointsDisplay: string
  currentTierName: string
  currentTierIcon: string
  upgradeTitle: string
  upgradeHint: string
  progressWidth: string
  maxDiscountRateLabel: string
  statusBarHeight: number
  navigationHeight: number
  showPointsRuleModal: boolean
}

function getTierBaseName(name: string): string {
  const normalizedName = normalizeTierName(name)
  const displayNames: Record<string, string> = {
    普通: '普通',
    银: '银卡',
    金: '金卡',
    钻石: '钻石',
  }
  return displayNames[normalizedName] || normalizedName
}

function getTierRows(levels: PointsLevelRule[], currentLevel: string): TierDisplay[] {
  const orderedLevels = levels.slice().sort((left, right) => left.growth_points - right.growth_points)
  return orderedLevels.map((level, index) => {
    const nextLevel = orderedLevels[index + 1]
    const maxPoints = nextLevel ? nextLevel.growth_points - 1 : null
    const matrixName = getTierBaseName(level.name)
    const rangeLabel = maxPoints === null
      ? `≥${level.growth_points}`
      : `${level.growth_points}-${maxPoints}`
    const modalRangeLabel = maxPoints === null
      ? `≥ ${level.growth_points}`
      : `${level.growth_points} - ${maxPoints}`

    return {
      ...level,
      min_points: level.growth_points,
      matrix_name: matrixName,
      member_name: `${matrixName}会员`,
      range_label: rangeLabel,
      modal_range_label: modalRangeLabel,
      is_current: normalizeTierName(level.name) === normalizeTierName(currentLevel),
      icon: getMemberTierIcon(level.name),
    }
  })
}

function formatPoints(value: number): string {
  return value.toLocaleString('en-US')
}

Page({
  onPageScroll: fadeCustomNavigation,

  data: {
    memberScene: PAGE_PHOTOS.memberScene,
    memberCard: PAGE_PHOTOS.memberCard,
    member: null,
    rules: null,
    tierRows: [],
    loading: true,
    errorMessage: '',
    growthPointsDisplay: '0',
    availablePointsDisplay: '0',
    currentTierName: '',
    currentTierIcon: '',
    upgradeTitle: '',
    upgradeHint: '',
    progressWidth: '0%',
    maxDiscountRateLabel: '20%',
    statusBarHeight: 0,
    navigationHeight: 44,
    navigationBackgroundOpacity: 0,
    showPointsRuleModal: false,
  } as MemberCenterData,

  onLoad() {
    // 使用系统胶囊位置计算标题栏，避免与原生控件重叠。
    const system = wx.getSystemInfoSync()
    const statusBarHeight = system.statusBarHeight || 0
    const capsule = wx.getMenuButtonBoundingClientRect()
    const navigationHeight = capsule.height ? (capsule.top - statusBarHeight) * 2 + capsule.height : 44
    this.setData({ statusBarHeight, navigationHeight })
  },

  onShow() {
    if (!getValidToken()) {
      wx.switchTab({ url: '/pages/home/index', success: () => wx.navigateTo({ url: '/pages/login/index' }) })
      return
    }
    void this.loadCenter()
  },

  async onPullDownRefresh() {
    await this.loadCenter()
    wx.stopPullDownRefresh()
  },

  async loadCenter() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const [member, rules] = await Promise.all([getMyMember(), getPointsRules()])
      const tierRows = getTierRows(rules.levels, member.level)
      const currentIndex = tierRows.findIndex((tier) => tier.is_current)
      const currentTier = currentIndex >= 0 ? tierRows[currentIndex] : undefined
      const nextTier = currentIndex >= 0 ? tierRows[currentIndex + 1] : undefined
      const hasNextTier = Boolean(nextTier && member.next_level_points > 0)

      this.setData({
        member,
        rules,
        tierRows,
        growthPointsDisplay: formatPoints(member.growth_points),
        availablePointsDisplay: formatPoints(member.points),
        currentTierName: currentTier?.member_name || `${getTierBaseName(member.level)}会员`,
        currentTierIcon: getMemberTierIcon(member.level),
        upgradeTitle: hasNextTier ? `升级至${nextTier?.member_name}` : '已达最高等级',
        upgradeHint: hasNextTier
          ? `距离升级还差 ${member.next_level_points} 成长积分`
          : '尊享全店最高抵扣比例',
        progressWidth: `${Math.max(0, Math.min(100, member.progress_percent))}%`,
        maxDiscountRateLabel: `${Math.round(rules.max_discount_rate * 100)}%`,
      })
    } catch (error) {
      this.setData({ errorMessage: error instanceof Error ? error.message : '会员资料读取失败' })
    } finally {
      this.setData({ loading: false })
    }
  },

  onPointsLogsTap() {
    wx.navigateTo({ url: '/pages/points-logs/index' })
  },

  onPointsRuleTap() {
    this.setData({ showPointsRuleModal: true })
  },

  onPointsRuleClose() {
    this.setData({ showPointsRuleModal: false })
  },
})

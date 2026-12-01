import type { PoolLength } from '@/types/database'
import { yardsToMiles } from '@/utils/yard'

export type MonthlySwimTotals = {
  checkIns: number
  yards: number
}

export type MonthlyTimedSwim = {
  event: string
  /** mm:ss.hh as stored in timed_record.time */
  time: string
  poolLength: PoolLength
  /** YYYY-MM-DD */
  date: string
  /** Set a personal best when recorded (even if since beaten). */
  isPB: boolean
}

export type MonthlyPersonalBest = {
  event: string
  time: string
  poolLength: PoolLength
  date: string
}

export type MonthlyTimedSwimSummary = {
  timedSwimCount: number
  /** One entry per event + pool length (fastest PB that month), by date. */
  personalBests: MonthlyPersonalBest[]
}

export type MonthlyRank = {
  rank: number
  /** Members with any swim activity that month. */
  of: number
}

export type MonthlyMilestone = {
  track: string
  threshold: number
  period: string
  /** YYYY-MM-DD of the earning swim. */
  swimDate: string
  /** Challenge / waypoint name when present. */
  label: string | null
  id: number
}

/** Display order matches Sidekick/Core/Models/MilestoneModels.swift. */
const MILESTONE_TRACK_RANK: Record<string, number> = {
  oceans_seven: 0,
  challenge_finish: 1,
  distance_lifetime: 2,
  distance_year: 3,
  stroke_FL: 4,
  streak_weeks: 5,
  practice_count: 6,
  stroke_BA: 7,
  stroke_BR: 8,
  challenge_waypoint: 9,
}

/** Badge copy matching the iOS MilestoneCatalog titles. */
export function milestoneBadgeTitle(milestone: {
  track: string
  threshold: number
  period?: string | null
  label?: string | null
}) {
  const { track, threshold, label } = milestone
  const period = milestone.period ?? ''
  switch (track) {
    case 'distance_lifetime':
      return `${threshold} lifetime miles`
    case 'distance_year':
      return `${threshold} miles in ${period}`
    case 'practice_count':
      return `${threshold} practices`
    case 'streak_weeks':
      return `${threshold}-week streak`
    case 'stroke_FL':
      return threshold === 1 ? 'Mile of Fly' : `${threshold} miles of fly`
    case 'stroke_BA':
      return `${threshold} miles of backstroke`
    case 'stroke_BR':
      return `${threshold} miles of breaststroke`
    case 'challenge_finish':
      return threshold === 1
        ? `${label ?? 'Challenge'} complete`
        : `${label ?? 'Challenge'} ×${threshold}`
    case 'challenge_waypoint':
      return label ?? `Waypoint ${threshold}`
    case 'oceans_seven':
      return `Oceans Seven ${period}`
    default:
      return 'Milestone'
  }
}

/**
 * Highest tier per track (and period), matching iOS `MilestoneCatalog.monthly`
 * for a single swimmer. Newest swim first.
 */
export function summarizeMonthlyMilestones(
  milestones: MonthlyMilestone[],
): MonthlyMilestone[] {
  const best = new Map<string, MonthlyMilestone>()
  for (const milestone of milestones) {
    const key = `${milestone.track}|${milestone.period}`
    const current = best.get(key)
    if (current && current.threshold >= milestone.threshold) continue
    best.set(key, milestone)
  }
  return [...best.values()].sort((a, b) => {
    const left = MILESTONE_TRACK_RANK[a.track] ?? Number.MAX_SAFE_INTEGER
    const right = MILESTONE_TRACK_RANK[b.track] ?? Number.MAX_SAFE_INTEGER
    if (left !== right) return left - right
    if (a.swimDate !== b.swimDate) return b.swimDate.localeCompare(a.swimDate)
    return b.id - a.id
  })
}

/** YYYY-MM for `<input type="month" />`. */
export function defaultReviewMonthValue(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/** Previous calendar month as YYYY-MM (used by the monthly cron). */
export function previousReviewMonthValue(date = new Date()) {
  return defaultReviewMonthValue(
    new Date(date.getFullYear(), date.getMonth() - 1, 1),
  )
}

export function parseReviewMonth(isoMonth: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(isoMonth.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month, isoMonth: `${match[1]}-${match[2]}` }
}

export function formatReviewMonthName(isoMonth: string) {
  const parsed = parseReviewMonth(isoMonth)
  if (!parsed) return isoMonth
  return new Intl.DateTimeFormat('en-US', { month: 'long' }).format(
    new Date(parsed.year, parsed.month - 1, 1),
  )
}

export function monthDateRange(isoMonth: string) {
  const parsed = parseReviewMonth(isoMonth)
  if (!parsed) {
    throw new Error('Invalid month. Use YYYY-MM.')
  }
  const { year, month } = parsed
  const start = `${parsed.isoMonth}-01`
  const endExclusive =
    month === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(month + 1).padStart(2, '0')}-01`
  return { start, endExclusive }
}

export function formatSwimCount(count: number) {
  return count.toLocaleString('en-US')
}

/** Per-member averages — one decimal when not a whole number. */
export function formatAverageCheckIns(average: number) {
  if (!Number.isFinite(average) || average <= 0) return '0'
  if (Number.isInteger(average)) return average.toLocaleString('en-US')
  return average.toLocaleString('en-US', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })
}

export function formatSwimMiles(yards: number) {
  const miles = yardsToMiles(yards)
  if (miles >= 100) return miles.toFixed(0)
  if (miles >= 10) return miles.toFixed(1)
  if (miles >= 1) return miles.toFixed(1)
  return miles.toFixed(2)
}

export function emptyMonthlySwimTotals(): MonthlySwimTotals {
  return { checkIns: 0, yards: 0 }
}

export type MonthlySwimHighlights = {
  averageCheckIns: number
  averageYards: number
  winnerCheckIns: number
  winnerYards: number
  memberCount: number
}

/**
 * Team averages (including members with zero activity) and leaderboard peaks
 * from per-user `aggr_distance` totals.
 */
export function summarizeMonthlySwimStats(
  byUser: Map<string, MonthlySwimTotals>,
  team: MonthlySwimTotals,
  memberCount: number,
): MonthlySwimHighlights {
  const n = Math.max(memberCount, 1)
  let winnerCheckIns = 0
  let winnerYards = 0
  for (const totals of byUser.values()) {
    if (totals.checkIns > winnerCheckIns) winnerCheckIns = totals.checkIns
    if (totals.yards > winnerYards) winnerYards = totals.yards
  }
  return {
    averageCheckIns: team.checkIns / n,
    averageYards: team.yards / n,
    winnerCheckIns,
    winnerYards,
    memberCount: n,
  }
}

/**
 * Leaderboard position by distance (check-ins break ties), matching the
 * review page's team race. Tied members share a rank (1, 2, 2, 4).
 */
export function rankMonthlySwimmers(
  byUser: Map<string, MonthlySwimTotals>,
): Map<string, MonthlyRank> {
  const active = [...byUser.entries()]
    .filter(([, t]) => t.checkIns > 0 || t.yards > 0)
    .sort(([, a], [, b]) => b.yards - a.yards || b.checkIns - a.checkIns)

  const ranks = new Map<string, MonthlyRank>()
  active.forEach(([userId, totals], index) => {
    const prev = index > 0 ? active[index - 1] : undefined
    const tied =
      prev &&
      prev[1].yards === totals.yards &&
      prev[1].checkIns === totals.checkIns
    const rank = tied ? ranks.get(prev[0])!.rank : index + 1
    ranks.set(userId, { rank, of: active.length })
  })
  return ranks
}

export function formatOrdinal(n: number) {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1:
      return `${n}st`
    case 2:
      return `${n}nd`
    case 3:
      return `${n}rd`
    default:
      return `${n}th`
  }
}

function parseSwimTimeHundredths(time: string) {
  const match = /^(\d+):(\d{1,2})(?:\.(\d{1,2}))?$/.exec(time.trim())
  if (!match) return Number.POSITIVE_INFINITY
  const hundredths = (match[3] ?? '0').padEnd(2, '0')
  return (
    Number(match[1]) * 6000 + Number(match[2]) * 100 + Number(hundredths)
  )
}

/** "00:27.02" → "27.02", "01:01.21" → "1:01.21" (swim-meet style). */
export function formatSwimTime(time: string) {
  const match = /^(\d+):(\d{1,2})(\.\d{1,2})?$/.exec(time.trim())
  if (!match) return time
  const minutes = Number(match[1])
  const fraction = match[3] ?? ''
  if (minutes === 0) return `${Number(match[2])}${fraction}`
  return `${minutes}:${match[2].padStart(2, '0')}${fraction}`
}

export function summarizeTimedSwims(
  swims: MonthlyTimedSwim[],
): MonthlyTimedSwimSummary {
  const fastestByEvent = new Map<string, MonthlyPersonalBest>()
  for (const swim of swims) {
    if (!swim.isPB) continue
    const key = `${swim.event.trim().toLowerCase()}|${swim.poolLength}`
    const current = fastestByEvent.get(key)
    if (
      !current ||
      parseSwimTimeHundredths(swim.time) < parseSwimTimeHundredths(current.time)
    ) {
      fastestByEvent.set(key, {
        event: swim.event.trim(),
        time: swim.time,
        poolLength: swim.poolLength,
        date: swim.date,
      })
    }
  }
  return {
    timedSwimCount: swims.length,
    personalBests: [...fastestByEvent.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
  }
}

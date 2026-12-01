import { DEMO_PROFILES, DEMO_WORKOUT_LOGS } from '@/lib/admin-demo-data'
import { isAdminDemoMode } from '@/lib/admin-demo-server'
import {
  emptyMonthlySwimTotals,
  monthDateRange,
  type MonthlyMilestone,
  type MonthlySwimTotals,
  type MonthlyTimedSwim,
} from '@/lib/monthly-swim-stats-shared'
import { createClient } from '@/supabase/server'
import type { Database } from '@/types/database'
import type { SupabaseClient } from '@supabase/supabase-js'

export type {
  MonthlyMilestone,
  MonthlyRank,
  MonthlySwimTotals,
  MonthlyTimedSwim,
  MonthlyTimedSwimSummary,
} from '@/lib/monthly-swim-stats-shared'
export {
  defaultReviewMonthValue,
  formatAverageCheckIns,
  formatReviewMonthName,
  formatSwimCount,
  formatSwimMiles,
  milestoneBadgeTitle,
  monthDateRange,
  parseReviewMonth,
  previousReviewMonthValue,
  rankMonthlySwimmers,
  summarizeMonthlyMilestones,
  summarizeMonthlySwimStats,
  summarizeTimedSwims,
} from '@/lib/monthly-swim-stats-shared'

export type MonthlySwimStats = {
  team: MonthlySwimTotals
  byUser: Map<string, MonthlySwimTotals>
}

type DbClient = SupabaseClient<Database>

/** Demo fixture distances keyed by workout_log.workoutId (yards). */
const DEMO_WORKOUT_DISTANCE: Record<number, number> = {
  101: 2800,
  102: 3200,
  103: 3000,
  104: 2500,
  105: 3100,
  106: 2900,
  107: 2700,
  108: 3300,
  109: 2400,
  110: 2600,
  111: 3000,
  112: 2800,
  113: 3100,
}

function addLogToMap(
  map: Map<string, MonthlySwimTotals>,
  userId: string,
  yards: number,
) {
  const entry = map.get(userId) ?? emptyMonthlySwimTotals()
  entry.checkIns += 1
  entry.yards += yards
  map.set(userId, entry)
}

function addAggrToMap(
  map: Map<string, MonthlySwimTotals>,
  userId: string,
  checkIns: number,
  yards: number,
) {
  const entry = map.get(userId) ?? emptyMonthlySwimTotals()
  entry.checkIns += checkIns
  entry.yards += yards
  map.set(userId, entry)
}

function aggregateDemoStats(
  isoMonth: string,
  userIds: string[],
): MonthlySwimStats {
  const userSet = new Set(userIds)
  const { start, endExclusive } = monthDateRange(isoMonth)
  const byUser = new Map<string, MonthlySwimTotals>()
  const team = emptyMonthlySwimTotals()

  for (const row of DEMO_WORKOUT_LOGS) {
    const uid = row.createdBy
    const date = row.date
    if (
      !uid ||
      !userSet.has(uid) ||
      !date ||
      date < start ||
      date >= endExclusive
    ) {
      continue
    }
    const yards =
      (row.workoutId != null ? DEMO_WORKOUT_DISTANCE[row.workoutId] : 0) ?? 0
    addLogToMap(byUser, uid, yards)
    team.checkIns += 1
    team.yards += yards
  }

  return { team, byUser }
}

type AggrDistanceRow = {
  userId: string
  distance: number
  count: number
}

/**
 * Monthly swim totals for a member cohort.
 * Keys in byUser are profile.userId (auth UUID).
 * Production reads pre-aggregated rows from `aggr_distance` (span=month).
 */
export async function getMonthlySwimStats(
  isoMonth: string,
  userIds: Array<string | null | undefined>,
  supabase: DbClient = createClient(),
): Promise<MonthlySwimStats> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))]
  if (ids.length === 0) {
    return { team: emptyMonthlySwimTotals(), byUser: new Map() }
  }

  if (isAdminDemoMode()) {
    return aggregateDemoStats(isoMonth, ids)
  }

  const { start } = monthDateRange(isoMonth)
  const aggrRows: AggrDistanceRow[] = []

  const pageSize = 1000
  let from = 0
  for (;;) {
    const { data, error } = await supabase
      .from('aggr_distance')
      .select('userId, distance, count')
      .eq('span', 'month')
      .eq('start', start)
      .in('userId', ids)
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('monthly swim stats query failed', error.message)
      break
    }

    const rows = (data ?? []) as AggrDistanceRow[]
    aggrRows.push(...rows)

    if (rows.length < pageSize) break
    from += pageSize
  }

  const byUser = new Map<string, MonthlySwimTotals>()
  const team = emptyMonthlySwimTotals()

  for (const row of aggrRows) {
    const yards = Number(row.distance) || 0
    const checkIns = Number(row.count) || 0
    addAggrToMap(byUser, row.userId, checkIns, yards)
    team.checkIns += checkIns
    team.yards += yards
  }

  return { team, byUser }
}

const TIMED_RECORD_COLUMNS =
  'id, createdBy, date, swimEvent, time, poolLength, isPR, wasPR'

/**
 * Timed swims recorded in the month, keyed by profile.userId.
 * The swim date is timed_record.date, falling back to the linked
 * workout_log.date when the record has none.
 */
export async function getMonthlyTimedSwims(
  isoMonth: string,
  userIds: Array<string | null | undefined>,
  supabase: DbClient = createClient(),
): Promise<Map<string, MonthlyTimedSwim[]>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))]
  const byUser = new Map<string, MonthlyTimedSwim[]>()
  if (ids.length === 0 || isAdminDemoMode()) return byUser

  const { start, endExclusive } = monthDateRange(isoMonth)
  const seen = new Set<number>()
  const pageSize = 1000

  const add = (row: {
    id: number
    createdBy: string
    date: string
    swimEvent: string
    time: string
    poolLength: MonthlyTimedSwim['poolLength']
    isPR: boolean | null
    wasPR: boolean | null
  }) => {
    if (seen.has(row.id)) return
    seen.add(row.id)
    const list = byUser.get(row.createdBy) ?? []
    list.push({
      event: row.swimEvent,
      time: row.time,
      poolLength: row.poolLength,
      date: row.date,
      isPB: !!row.isPR || !!row.wasPR,
    })
    byUser.set(row.createdBy, list)
  }

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('timed_record')
      .select(TIMED_RECORD_COLUMNS)
      .in('createdBy', ids)
      .gte('date', start)
      .lt('date', endExclusive)
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('monthly timed swims query failed', error.message)
      break
    }
    const rows = data ?? []
    for (const row of rows) {
      if (row.date) add({ ...row, date: row.date })
    }
    if (rows.length < pageSize) break
  }

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('timed_record')
      .select(`${TIMED_RECORD_COLUMNS}, workout_log!inner(date)`)
      .in('createdBy', ids)
      .is('date', null)
      .gte('workout_log.date', start)
      .lt('workout_log.date', endExclusive)
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('monthly timed swims (log date) query failed', error.message)
      break
    }
    const rows = data ?? []
    for (const row of rows) {
      const logDate = row.workout_log?.date
      if (logDate) add({ ...row, date: logDate })
    }
    if (rows.length < pageSize) break
  }

  return byUser
}

const MILESTONE_COLUMNS =
  'id, userId, track, threshold, period, label, workoutLogId, backfilled'

/**
 * Milestones earned in the month (by earning swim date), keyed by userId.
 * Backfilled rows are excluded — they weren't earned in a particular month.
 * Matches the iOS monthly review grouping on `workout_log.date`.
 */
export async function getMonthlyMilestones(
  isoMonth: string,
  userIds: Array<string | null | undefined>,
  supabase: DbClient = createClient(),
): Promise<Map<string, MonthlyMilestone[]>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))]
  const byUser = new Map<string, MonthlyMilestone[]>()
  if (ids.length === 0 || isAdminDemoMode()) return byUser

  const { start, endExclusive } = monthDateRange(isoMonth)
  const pageSize = 1000

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('milestone')
      .select(`${MILESTONE_COLUMNS}, workout_log!inner(date)`)
      .in('userId', ids)
      .eq('backfilled', false)
      .gte('workout_log.date', start)
      .lt('workout_log.date', endExclusive)
      .order('id')
      .range(from, from + pageSize - 1)

    if (error) {
      console.error('monthly milestones query failed', error.message)
      break
    }

    const rows = data ?? []
    for (const row of rows) {
      const swimDate = row.workout_log?.date
      if (!swimDate) continue
      const list = byUser.get(row.userId) ?? []
      list.push({
        id: row.id,
        track: row.track,
        threshold: row.threshold,
        period: row.period ?? '',
        label: row.label ?? null,
        swimDate,
      })
      byUser.set(row.userId, list)
    }
    if (rows.length < pageSize) break
  }

  return byUser
}

/** All non-deactivated member auth UUIDs (RLS-scoped unless using service role). */
export async function getTeamMemberUserIds(
  supabase: DbClient = createClient(),
): Promise<string[]> {
  if (isAdminDemoMode()) {
    return DEMO_PROFILES.filter(
      (p) => p.status !== 'deactivated' && p.userId,
    ).map((p) => p.userId!)
  }

  const { data, error } = await supabase
    .from('profile')
    .select('userId')
    .neq('status', 'deactivated')
    .limit(5000)

  if (error) {
    console.error('profile userId query failed', error.message)
    return []
  }

  return (data ?? [])
    .map((row) => row.userId)
    .filter((id): id is string => !!id)
}

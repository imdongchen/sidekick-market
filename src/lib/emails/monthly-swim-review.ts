import {
  formatOrdinal,
  formatSwimTime,
  milestoneBadgeTitle,
  type MonthlyMilestone,
  type MonthlyPersonalBest,
  type MonthlyRank,
} from '@/lib/monthly-swim-stats-shared'

export const MONTHLY_REVIEW_CAMPAIGN = 'monthly-swim-review'

const MAX_LISTED_PBS = 6
const MAX_LISTED_MILESTONES = 6

export type MonthlyReviewVars = {
  firstName: string
  monthName: string
  averageCheckIns: string
  averageMiles: string
  winnerCheckIns: string
  winnerMiles: string
  userCheckIns: number
  userMiles: string
  hasNoCheckIns: boolean
  rank: MonthlyRank | null
  timedSwimCount: number
  personalBests: MonthlyPersonalBest[]
  /** Highest tier per track earned this month (already reduced). */
  milestones: MonthlyMilestone[]
}

export function monthlyReviewSubject(monthName: string) {
  return `Your ${monthName} Swim Review`
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function buildRankSentence(rank: MonthlyRank | null) {
  if (!rank) {
    return 'Keep stacking those check-ins — can you beat the monthly leader next time?'
  }
  if (rank.rank === 1) {
    return `That puts you at <strong>#1 of ${plural(rank.of, 'swimmer')}</strong> on the leaderboard — you topped the month! Can you defend the top spot next month?`
  }
  return `That puts you <strong>${formatOrdinal(rank.rank)} of ${plural(rank.of, 'swimmer')}</strong> on the leaderboard. Keep stacking those check-ins — can you climb higher next month?`
}

function buildPersonalBestsHtml(personalBests: MonthlyPersonalBest[]) {
  const listed = personalBests.slice(0, MAX_LISTED_PBS)
  const remaining = personalBests.length - listed.length
  const rows = listed
    .map(
      (pb) => `<tr>
                      <td style="padding: 6px 0; font-size: 15px; color: #422006;">${escapeHtml(pb.event)} <span style="font-size: 12px; color: #a16207;">${pb.poolLength}</span></td>
                      <td align="right" style="padding: 6px 0; font-size: 15px; font-weight: 700; color: #422006; white-space: nowrap;">${escapeHtml(formatSwimTime(pb.time))}</td>
                    </tr>`,
    )
    .join('')
  const more =
    remaining > 0
      ? `<p style="margin: 6px 0 0; font-size: 13px; color: #a16207;">+ ${plural(remaining, 'more PB')} in the Sidekick app</p>`
      : ''
  return `<div style="margin: 0 0 16px; padding: 14px 16px; background: #fefce8; border: 1px solid #fde68a; border-radius: 12px;">
                  <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #a16207;">New personal bests</p>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    ${rows}
                  </table>
                  ${more}
                </div>`
}

function buildTimedSwimsHtml(vars: MonthlyReviewVars) {
  if (vars.timedSwimCount === 0) {
    return `<p style="margin: 0 0 16px; font-size: 16px; line-height: 1.55;">
                  No timed swims in ${vars.monthName} — log a time in Sidekick to start tracking your PBs.
                </p>`
  }
  const pbCount = vars.personalBests.length
  const summary =
    pbCount > 0
      ? `You recorded <strong>${plural(vars.timedSwimCount, 'timed swim')}</strong> and set <strong>${plural(pbCount, 'new PB')}</strong>:`
      : `You recorded <strong>${plural(vars.timedSwimCount, 'timed swim')}</strong>. No new PBs this time — keep chasing them!`
  return `<p style="margin: 0 0 ${pbCount > 0 ? '12px' : '16px'}; font-size: 16px; line-height: 1.55;">
                  ${summary}
                </p>${pbCount > 0 ? buildPersonalBestsHtml(vars.personalBests) : ''}`
}

function buildMilestonesHtml(milestones: MonthlyMilestone[]) {
  if (milestones.length === 0) return ''
  const listed = milestones.slice(0, MAX_LISTED_MILESTONES)
  const remaining = milestones.length - listed.length
  const rows = listed
    .map(
      (milestone) => `<tr>
                      <td style="padding: 6px 0; font-size: 15px; color: #1e3a8a;">${escapeHtml(milestoneBadgeTitle(milestone))}</td>
                    </tr>`,
    )
    .join('')
  const more =
    remaining > 0
      ? `<p style="margin: 6px 0 0; font-size: 13px; color: #1d4ed8;">+ ${plural(remaining, 'more milestone')} in the Sidekick app</p>`
      : ''
  return `<div style="margin: 0 0 16px; padding: 14px 16px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px;">
                  <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #1d4ed8;">Milestones unlocked</p>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    ${rows}
                  </table>
                  ${more}
                </div>`
}

function buildPersonalBlockHtml(vars: MonthlyReviewVars) {
  if (vars.hasNoCheckIns) {
    return `<p style="margin: 0 0 16px; padding: 14px 16px; background: #f0f9ff; border-radius: 12px; font-size: 16px; line-height: 1.55; color: #0c4a6e;">
                  We missed your check-ins in ${vars.monthName}. Teammates averaged <strong>${vars.averageCheckIns} check-ins</strong> — open Sidekick, log your next swim, and climb back onto the board. Every check-in counts.
                </p>`
  }
  return `<p style="margin: 0 0 16px; font-size: 16px; line-height: 1.55;">
                  You logged <strong>${plural(vars.userCheckIns, 'check-in')}</strong> and swam <strong>${vars.userMiles} miles</strong> in ${vars.monthName}. ${buildRankSentence(vars.rank)}
                </p>
                ${buildMilestonesHtml(vars.milestones)}
                ${buildTimedSwimsHtml(vars)}`
}

function buildAppSectionHtml(hasNoCheckIns: boolean) {
  if (hasNoCheckIns) return ''
  return `<tr>
              <td style="padding: 16px 28px 8px">
                <h2
                  style="
                    margin: 0 0 12px;
                    font-size: 18px;
                    font-weight: 700;
                    color: #09090b;
                  "
                >
                  Keep the streak going
                </h2>
                <p style="margin: 0 0 16px; font-size: 16px; line-height: 1.55">
                  Jump into Sidekick to log today’s swim and see how you stack up.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td>
                      <a
                        href="https://sidekickswim.com/open"
                        style="
                          display: inline-block;
                          background: #09090b;
                          color: #ffffff;
                          text-decoration: none;
                          font-size: 15px;
                          font-weight: 600;
                          padding: 12px 20px;
                          border-radius: 10px;
                        "
                        >Open Sidekick</a
                      >
                    </td>
                  </tr>
                </table>
              </td>
            </tr>`
}

export function personalizeMonthlyReviewEmail(
  html: string,
  vars: MonthlyReviewVars,
) {
  return html
    .replaceAll('{{firstName}}', vars.firstName || 'there')
    .replaceAll('{{MONTH}}', vars.monthName)
    .replaceAll('{{AVG_CHECK_INS}}', vars.averageCheckIns)
    .replaceAll('{{AVG_MILES}}', vars.averageMiles)
    .replaceAll('{{WINNER_CHECK_INS}}', vars.winnerCheckIns)
    .replaceAll('{{WINNER_MILES}}', vars.winnerMiles)
    .replaceAll('{{PERSONAL_BLOCK}}', buildPersonalBlockHtml(vars))
    .replaceAll('{{APP_SECTION}}', buildAppSectionHtml(vars.hasNoCheckIns))
}

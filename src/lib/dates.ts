/**
 * Date helpers for `date` columns ('YYYY-MM-DD'). The week and the season
 * always start on a Monday in America/Sao_Paulo; the authoritative Monday
 * comes from the database (`current_week_start()`), so these helpers only do
 * arithmetic on top of it, in UTC, where days are never 23 or 25 hours long.
 */

/** A season is 4 weeks. */
export const SEASON_DAYS = 28

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Whole days from `from` to `to` (negative when `to` comes first). */
export function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

/** '2026-12-21' -> '21/12'. */
export function formatDayMonth(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${day}/${month}`
}

/** '2026-12-21' -> '21/12/2026'. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

/** Last day of the 4-week season that starts on `seasonStart`. */
export function seasonEnd(seasonStart: string): string {
  return addDays(seasonStart, SEASON_DAYS - 1)
}

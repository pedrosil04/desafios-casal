import { SEASON_DAYS, addDays, daysBetween } from './dates'
import type { Tables } from './database.types'

export type Goal = Tables<'goals'>

export type SeasonPlan = {
  /** The season the person is allowed to write to right now. */
  editableSeason: string
  /** The season in force this week, if there is one. */
  activeSeason: string | null
  /** True when the editable season has not started yet. */
  editsFutureSeason: boolean
}

/**
 * Goals only change at the turn of a season, so what the person may edit
 * depends on which season is running. The database enforces the same rule
 * (trigger `goals_check_season` plus the update policy on `goals`); this only
 * decides what the screen offers.
 */
export function planSeasons(goals: Goal[], currentWeek: string): SeasonPlan {
  const seasons = [...new Set(goals.map((g) => g.season_start))].sort()

  const future = seasons.find((s) => s > currentWeek) ?? null
  const active =
    [...seasons]
      .reverse()
      .find((s) => s <= currentWeek && daysBetween(s, currentWeek) < SEASON_DAYS) ?? null

  if (future) return { editableSeason: future, activeSeason: active, editsFutureSeason: true }
  if (active) {
    return { editableSeason: addDays(active, SEASON_DAYS), activeSeason: active, editsFutureSeason: true }
  }
  return { editableSeason: currentWeek, activeSeason: null, editsFutureSeason: false }
}

/** The goal for one category in one season, if it exists. */
export function goalFor(goals: Goal[], season: string, category: Goal['category']): Goal | undefined {
  return goals.find((g) => g.season_start === season && g.category === category)
}

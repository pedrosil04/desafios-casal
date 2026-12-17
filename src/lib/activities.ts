import { supabase } from './supabase'
import type { Tables } from './database.types'

export type Activity = Tables<'activities'>

/**
 * The calendar day in Brasília, as 'YYYY-MM-DD'. Intl does the timezone work,
 * so there is no arithmetic to get wrong. The rule itself lives in the
 * database, in the `one_gym_per_day` index.
 */
export function brasiliaDay(when: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(when)
}

/** Who in the couple already checked in at the gym today. */
export async function gymCheckinsToday(): Promise<{ userIds: string[]; error: unknown }> {
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('activities')
    .select('user_id, created_at')
    .eq('category', 'gym')
    .gte('created_at', since)

  if (error) return { userIds: [], error }

  const today = brasiliaDay()
  const userIds = data
    .filter((row) => brasiliaDay(new Date(row.created_at)) === today)
    .map((row) => row.user_id)

  return { userIds: [...new Set(userIds)], error: null }
}

/**
 * Uploads the proof and records the check-in.
 *
 * The row id is minted here so the photo can be named before the insert:
 * `activities` has no update grant, so `proof_path` cannot be filled in later.
 * The photo goes first because a row without its proof would count towards the
 * score with nothing to show; a photo without a row only wastes bytes.
 */
export async function createGymCheckin({
  coupleId,
  userId,
  photo,
  note,
}: {
  coupleId: string
  userId: string
  photo: Blob
  note: string
}): Promise<{ error: unknown }> {
  // Checked here too, so a refused second check-in does not leave an orphan
  // photo in the bucket. The rule itself is the `one_gym_per_day` index.
  const { userIds, error: todayError } = await gymCheckinsToday()
  if (todayError) return { error: todayError }
  if (userIds.includes(userId)) return { error: new Error('one_gym_per_day') }

  const id = crypto.randomUUID()
  const path = `${coupleId}/${userId}/${id}.webp`

  const { error: uploadError } = await supabase.storage
    .from('proofs')
    .upload(path, photo, { contentType: 'image/webp', upsert: false })
  if (uploadError) return { error: uploadError }

  // The server overrides user_id, couple_id, created_at and status on insert.
  const { error: insertError } = await supabase.from('activities').insert({
    id,
    user_id: userId,
    couple_id: coupleId,
    category: 'gym',
    proof_path: path,
    note: note.trim() || null,
  })

  return { error: insertError }
}

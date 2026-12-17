import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { formatDate, seasonEnd } from '../lib/dates'
import { goalFor, planSeasons, type Goal, type SeasonPlan } from '../lib/seasons'
import { Button, Field, Notice, Screen } from '../ui/Screen'

type Loaded = {
  currentWeek: string
  goals: Goal[]
  plan: SeasonPlan
  score: number | null
}

export function Settings({ onBack }: { onBack: () => void }) {
  const { profile, refresh } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [name, setName] = useState(profile?.display_name ?? '')
  const [gym, setGym] = useState('')
  const [study, setStudy] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const userId = profile?.id

  const load = useCallback(async () => {
    if (!userId) return

    // The Monday of the current week comes from the database, in Brasília time.
    const { data: week, error: weekError } = await supabase.rpc('current_week_start')
    if (weekError || !week) {
      setError(errorMessage(weekError))
      return
    }

    const { data: goals, error: goalsError } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .order('season_start')
    if (goalsError) {
      setError(errorMessage(goalsError))
      return
    }

    const plan = planSeasons(goals, week)
    const { data: scoreRow } = await supabase
      .from('weekly_scores')
      .select('score')
      .eq('user_id', userId)
      .eq('week_start', week)
      .maybeSingle()

    // A new season starts from the goals in force, so nobody faces a blank form.
    const prefill = (category: Goal['category']) =>
      goalFor(goals, plan.editableSeason, category) ??
      (plan.activeSeason ? goalFor(goals, plan.activeSeason, category) : undefined)

    setGym(String(prefill('gym')?.weekly_target ?? ''))
    setStudy(String(prefill('study')?.weekly_target ?? ''))
    setData({ currentWeek: week, goals, plan, score: scoreRow?.score ?? null })
  }, [userId])

  useEffect(() => {
    // Fetching from the database is exactly the external system this effect is
    // for; every setState inside load() happens after an await.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function saveGoal(category: Goal['category'], target: number, season: string, goals: Goal[]) {
    const existing = goalFor(goals, season, category)
    if (existing) {
      if (existing.weekly_target === target) return null
      const { error: updateError } = await supabase
        .from('goals')
        .update({ weekly_target: target })
        .eq('id', existing.id)
      return updateError
    }
    const { error: insertError } = await supabase
      .from('goals')
      .insert({ user_id: userId!, category, weekly_target: target, season_start: season })
    return insertError
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!data || !userId) return

    const gymTarget = Number(gym)
    const studyTarget = Number(study)
    if (!Number.isInteger(gymTarget) || gymTarget < 1 || gymTarget > 14) {
      setError('Treinos por semana: um número inteiro de 1 a 14.')
      return
    }
    if (!Number.isInteger(studyTarget) || studyTarget < 25) {
      setError('Minutos de estudo por semana: pelo menos 25, o tamanho de uma sessão.')
      return
    }
    const cleanName = name.trim()
    if (cleanName.length < 1 || cleanName.length > 40) {
      setError('O nome precisa ter de 1 a 40 caracteres.')
      return
    }

    setSaving(true)
    setError('')
    setSaved(false)

    const season = data.plan.editableSeason
    const failure =
      (await saveGoal('gym', gymTarget, season, data.goals)) ??
      (await saveGoal('study', studyTarget, season, data.goals)) ??
      (cleanName !== profile?.display_name
        ? (await supabase.from('profiles').update({ display_name: cleanName }).eq('id', userId)).error
        : null)

    if (failure) {
      setError(errorMessage(failure))
    } else {
      setSaved(true)
      await refresh()
      await load()
    }
    setSaving(false)
  }

  if (!data) {
    return (
      <Screen title="Ajustes" subtitle={error ? undefined : 'Carregando…'}>
        {error && <Notice kind="error">{error}</Notice>}
        <Button variant="ghost" onClick={onBack}>
          Voltar
        </Button>
      </Screen>
    )
  }

  const { plan, score } = data
  const seasonLabel = `${formatDate(plan.editableSeason)} a ${formatDate(seasonEnd(plan.editableSeason))}`

  return (
    <Screen
      title="Ajustes"
      subtitle={
        plan.editsFutureSeason
          ? `A temporada em curso está fechada. Você está editando a próxima: ${seasonLabel}.`
          : `Metas da temporada de ${seasonLabel}.`
      }
    >
      {plan.activeSeason && (
        <dl className="rounded-xl border border-zinc-300 p-4 text-sm dark:border-zinc-700">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600 dark:text-zinc-400">Em vigor até {formatDate(seasonEnd(plan.activeSeason))}</dt>
            <dd className="font-medium">
              {goalFor(data.goals, plan.activeSeason, 'gym')?.weekly_target ?? '—'} treinos ·{' '}
              {goalFor(data.goals, plan.activeSeason, 'study')?.weekly_target ?? '—'} min
            </dd>
          </div>
          {score !== null && (
            <div className="mt-2 flex justify-between gap-4">
              <dt className="text-zinc-600 dark:text-zinc-400">Placar desta semana</dt>
              <dd className="font-semibold">{score}%</dd>
            </div>
          )}
        </dl>
      )}
      <form onSubmit={save} className="space-y-4">
        <Field
          label="Seu nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="name"
        />
        <Field
          label="Treinos por semana"
          type="number"
          inputMode="numeric"
          min={1}
          max={14}
          step={1}
          value={gym}
          onChange={(e) => setGym(e.target.value)}
          hint="Conta no máximo 1 check-in de academia por dia."
        />
        <Field
          label="Minutos de estudo por semana"
          type="number"
          inputMode="numeric"
          min={25}
          step={5}
          value={study}
          onChange={(e) => setStudy(e.target.value)}
          hint="Cada sessão tem no mínimo 25 minutos."
        />
        {error && <Notice kind="error">{error}</Notice>}
        {saved && !error && (
          <Notice kind="ok">
            Metas salvas.{' '}
            {score === null
              ? 'O placar começa quando a temporada abrir.'
              : `Placar desta semana: ${score}%.`}
          </Notice>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar metas'}
        </Button>
        <Button type="button" variant="ghost" onClick={onBack}>
          Voltar
        </Button>
      </form>
    </Screen>
  )
}

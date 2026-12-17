import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { createGymCheckin } from '../lib/activities'
import { capturePhoto, type Photo } from '../lib/photo'
import { errorMessage } from '../lib/errors'
import { Button, Notice, Screen } from '../ui/Screen'

type Step = 'starting' | 'live' | 'preview' | 'sending' | 'done'

function cameraError(error: unknown): string {
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'A câmera só funciona em HTTPS. Abra o app pelo endereço publicado.'
  }
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError') {
    return 'Permita o acesso à câmera no navegador para fazer o check-in.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Nenhuma câmera encontrada neste aparelho.'
  }
  if (name === 'NotReadableError') {
    return 'A câmera está ocupada por outro app. Feche-o e tente de novo.'
  }
  return errorMessage(error)
}

/** Full-screen camera: no gallery, as the spec requires. */
export function GymCheckin({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { profile, couple } = useAuth()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const photoRef = useRef<Photo | null>(null)

  const [step, setStep] = useState<Step>('starting')
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState<number | null>(null)

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('inseguro')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
        setStep('live')
      } catch (cause) {
        if (!cancelled) setError(cameraError(cause))
      }
    })()

    return () => {
      cancelled = true
      stopCamera()
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.url)
    }
  }, [stopCamera])

  function take() {
    if (!videoRef.current) return
    void (async () => {
      try {
        const shot = await capturePhoto(videoRef.current!)
        photoRef.current = shot
        setPhoto(shot)
        setStep('preview')
      } catch (cause) {
        setError(errorMessage(cause))
      }
    })()
  }

  function retake() {
    if (photo) URL.revokeObjectURL(photo.url)
    photoRef.current = null
    setPhoto(null)
    setError('')
    setStep('live')
  }

  async function send() {
    if (!photo || !profile?.couple_id || !couple) return
    setStep('sending')
    setError('')
    const startedAt = performance.now()

    const { error: sendError } = await createGymCheckin({
      coupleId: couple.id,
      userId: profile.id,
      photo: photo.blob,
      note,
    })

    if (sendError) {
      setError(errorMessage(sendError))
      setStep('preview')
      return
    }

    setSeconds((performance.now() - startedAt) / 1000)
    stopCamera()
    setStep('done')
  }

  if (step === 'done') {
    return (
      <Screen title="Check-in enviado" subtitle="Seu par recebe no feed e tem 24 h para contestar.">
        <Notice kind="ok">
          Enviado em {seconds?.toFixed(1)} s. Vale 1 treino de hoje.
        </Notice>
        <Button onClick={onDone}>Voltar para Hoje</Button>
      </Screen>
    )
  }

  if (error && step === 'starting') {
    return (
      <Screen title="Check-in academia" subtitle="A câmera não abriu.">
        <Notice kind="error">{error}</Notice>
        <Button variant="ghost" onClick={onCancel}>
          Voltar
        </Button>
      </Screen>
    )
  }

  return (
    <main className="fixed inset-0 flex flex-col bg-black text-white">
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${photo ? 'invisible' : ''}`}
        />
        {photo && (
          <img src={photo.url} alt="Foto do treino" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {step === 'starting' && (
          <p className="absolute inset-0 flex items-center justify-center text-sm">Abrindo a câmera…</p>
        )}
      </div>

      <div className="space-y-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && <Notice kind="error">{error}</Notice>}

        {step === 'live' && (
          <>
            <Button onClick={take}>Tirar foto</Button>
            <Button variant="ghost" onClick={onCancel} className="border-white/40 text-white hover:bg-white/10">
              Cancelar
            </Button>
          </>
        )}

        {(step === 'preview' || step === 'sending') && (
          <>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Observação (opcional)</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
                placeholder="Perna, 50 min"
                className="min-h-12 w-full rounded-xl border border-white/40 bg-transparent px-4 text-base placeholder:text-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
              />
            </label>
            <Button onClick={() => void send()} disabled={step === 'sending'}>
              {step === 'sending' ? 'Enviando…' : 'Enviar'}
            </Button>
            <Button
              variant="ghost"
              onClick={retake}
              disabled={step === 'sending'}
              className="border-white/40 text-white hover:bg-white/10"
            >
              Tirar outra
            </Button>
          </>
        )}
      </div>
    </main>
  )
}

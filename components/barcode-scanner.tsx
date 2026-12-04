'use client'

import { useEffect, useRef, useState } from 'react'
import { SwitchCamera, X, Zap, ZapOff } from 'lucide-react'
import { secondaryButton } from '@/components/form'

const FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'itf',
  'codabar',
  'qr_code',
  'data_matrix',
  'pdf417',
  'aztec',
]

type Detector = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> }
type DetectorCtor = {
  new (o?: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

async function createDetector(): Promise<Detector> {
  const native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
  if (native) {
    try {
      const supported = (await native.getSupportedFormats?.()) ?? FORMATS
      const formats = FORMATS.filter((f) => supported.includes(f))
      if (formats.length > 0) return new native({ formats })
    } catch {
      // fall through to the WASM implementation
    }
  }
  const { BarcodeDetector } = await import('barcode-detector/ponyfill')
  return new (BarcodeDetector as unknown as DetectorCtor)({ formats: FORMATS })
}

let detectorPromise: Promise<Detector> | null = null
function getDetector() {
  detectorPromise ??= createDetector().catch((err) => {
    detectorPromise = null
    throw err
  })
  return detectorPromise
}

type Lens = { id: string; label: string }

function lensLabel(raw: string, index: number) {
  if (/ultra/i.test(raw)) return 'Ultra wide'
  if (/tele/i.test(raw)) return 'Telephoto'
  if (/macro/i.test(raw)) return 'Macro'
  if (/wide/i.test(raw)) return 'Wide'
  return `Lens ${index + 1}`
}

function pickBackLenses(devices: MediaDeviceInfo[]): Lens[] {
  const video = devices.filter((d) => d.kind === 'videoinput' && d.deviceId)
  const back = video.filter((d) => !/front|user|selfie|depth/i.test(d.label))
  const labelledBack = back.filter((d) => /back|rear|environment/i.test(d.label))
  const list = labelledBack.length > 0 ? labelledBack : back
  return list.map((d, i) => ({ id: d.deviceId, label: lensLabel(d.label, i) }))
}

function pickMainLens(devices: MediaDeviceInfo[]): string | undefined {
  const lenses = devices.filter((d) => d.kind === 'videoinput' && d.deviceId && !/front|user|selfie/i.test(d.label))
  const preferred = lenses.filter((d) => !/ultra|wide|macro|depth|tele/i.test(d.label))
  const back = preferred.filter((d) => /back|rear|environment/i.test(d.label))
  const main = back.find((d) => /camera2 0|main/i.test(d.label)) ?? back[0] ?? preferred[0]
  return main?.deviceId
}

function cameraMessage(err: unknown) {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission was denied. Allow camera access in your browser settings, or type the barcode instead.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No camera was found on this device. Type the barcode instead.'
  }
  return 'The camera could not be started. Type the barcode instead.'
}

export function BarcodeScanner({ onDetect, onClose }: { onDetect: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [lenses, setLenses] = useState<Lens[]>([])
  const [activeLens, setActiveLens] = useState<string | null>(null)
  const [chosenLens, setChosenLens] = useState<string | null>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const onDetectRef = useRef(onDetect)
  onDetectRef.current = onDetect

  async function toggleTorch() {
    const track = trackRef.current
    if (!track) return
    const next = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] })
      setTorchOn(next)
    } catch {
      setTorchSupported(false)
    }
  }

  useEffect(() => {
    let stream: MediaStream | null = null
    let frame = 0
    let cancelled = false
    let busy = false
    let lastCode = ''
    let streak = 0

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera access needs a secure (https) connection. Type the barcode instead.')
        return
      }
      try {
        const baseVideo: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        }
        const [detector, first] = await Promise.all([
          getDetector(),
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: chosenLens
              ? { ...baseVideo, deviceId: { exact: chosenLens } }
              : { ...baseVideo, facingMode: { ideal: 'environment' } },
          }),
        ])
        let media = first
        try {
          // Labels are only available after permission is granted.
          const devices = await navigator.mediaDevices.enumerateDevices()
          if (!cancelled) setLenses(pickBackLenses(devices))
          const currentId = first.getVideoTracks()[0]?.getSettings().deviceId
          // Phones often open the ultra-wide lens by default; prefer the main one
          // unless the user picked a lens themselves.
          const main = chosenLens ? undefined : pickMainLens(devices)
          if (main && main !== currentId && !cancelled) {
            const better = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { ...baseVideo, deviceId: { exact: main } },
            })
            first.getTracks().forEach((t) => t.stop())
            media = better
          }
        } catch {
          // keep the default camera if switching fails
        }
        setActiveLens(media.getVideoTracks()[0]?.getSettings().deviceId ?? null)
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop())
          return
        }
        stream = media
        const video = videoRef.current
        if (!video) return
        video.srcObject = media
        await video.play()
        const track = media.getVideoTracks()[0]
        trackRef.current = track ?? null
        const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined
        setTorchSupported(Boolean(caps?.torch))
        setReady(true)

        const tick = async () => {
          if (cancelled) return
          if (!busy && video.readyState >= 2) {
            busy = true
            try {
              const codes = await detector.detect(video)
              const value = codes[0]?.rawValue?.trim()
              if (value) {
                // Require two consecutive identical reads to avoid misreads.
                streak = value === lastCode ? streak + 1 : 1
                lastCode = value
                if (streak >= 2) {
                  if (navigator.vibrate) navigator.vibrate(60)
                  cancelled = true
                  onDetectRef.current(value)
                  return
                }
              }
            } catch {
              // a failed frame is not fatal; try the next one
            }
            busy = false
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      } catch (err) {
        if (!cancelled) setError(cameraMessage(err))
      }
    }

    start()
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [chosenLens])

  function switchLens() {
    if (lenses.length < 2) return
    const index = lenses.findIndex((l) => l.id === activeLens)
    const next = lenses[(index + 1) % lenses.length]
    setReady(false)
    setTorchOn(false)
    setTorchSupported(false)
    setChosenLens(next.id)
  }

  const activeLabel = lenses.find((l) => l.id === activeLens)?.label

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-control border border-line bg-black">
        <video ref={videoRef} playsInline muted className="h-full w-full object-cover" aria-label="Camera preview" />
        {ready && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-3/5 w-5/6 rounded-control border-2 border-white/90" />
          </div>
        )}
        {ready && torchSupported && (
          <button
            type="button"
            onClick={toggleTorch}
            aria-pressed={torchOn}
            aria-label={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            className={`absolute right-3 top-3 flex size-11 items-center justify-center rounded-full border border-white/60 ${
              torchOn ? 'bg-white text-black' : 'bg-black/60 text-white'
            }`}
          >
            {torchOn ? <Zap className="size-5" aria-hidden="true" /> : <ZapOff className="size-5" aria-hidden="true" />}
          </button>
        )}
        {ready && lenses.length > 1 && (
          <button
            type="button"
            onClick={switchLens}
            aria-label={`Switch camera lens. Current: ${activeLabel ?? 'unknown'}`}
            className="absolute left-3 top-3 flex h-11 items-center gap-2 rounded-full border border-white/60 bg-black/60 px-4 text-sm font-medium text-white"
          >
            <SwitchCamera className="size-5" aria-hidden="true" />
            {activeLabel ?? 'Lens'}
          </button>
        )}
        {ready && !torchSupported && (
          <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-white/80">
            Flashlight is not available on this device.
          </p>
        )}
        {!ready && !error && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-white" role="status">
            Starting camera...
          </p>
        )}
        {error && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white" role="alert">
            {error}
          </p>
        )}
      </div>
      <p className="text-sm text-muted">Hold a barcode or QR code inside the frame. EAN, UPC, Code 128/39/93, ITF, Codabar, QR, Data Matrix, PDF417 and Aztec are supported.</p>
      <button type="button" onClick={onClose} className={secondaryButton}>
        <X className="size-4" aria-hidden="true" />
        Close camera
      </button>
    </div>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Zap, ZapOff } from 'lucide-react'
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
          createDetector(),
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { ...baseVideo, facingMode: { ideal: 'environment' } },
          }),
        ])
        let media = first
        // Phones often open the ultra-wide lens by default. Labels are only
        // available after permission is granted, so pick the main back camera now.
        try {
          const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput')
          const backCameras = devices.filter(
            (d) => /back|rear|environment/i.test(d.label) && !/ultra|wide|macro|depth|tele/i.test(d.label),
          )
          const currentId = first.getVideoTracks()[0]?.getSettings().deviceId
          const main = backCameras.find((d) => /(^|\s)(0|main)\b|camera2 0/i.test(d.label)) ?? backCameras[0]
          if (main && main.deviceId && main.deviceId !== currentId && !cancelled) {
            const better = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { ...baseVideo, deviceId: { exact: main.deviceId } },
            })
            first.getTracks().forEach((t) => t.stop())
            media = better
          }
        } catch {
          // keep the default camera if switching fails
        }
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
  }, [])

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

import { useEffect, useRef, useState } from 'react'
import AppIcon from '@/components/AppIcon'
import { normalizeBarcode } from '@shared/barcode'
import api from '@/services/api'
import { t } from '@/i18n'

// UPC-E is left out: its check digit needs expanding first, and typed codes cover it.
const FORMATS = ['ean_13', 'ean_8', 'upc_a']
const canScan = () =>
  typeof window !== 'undefined' &&
  'BarcodeDetector' in window &&
  Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Scan or type a packaged food's barcode (plan task M13). The camera starts only
 * after "Scan with camera" and stops as soon as a code is read, on Stop, or when
 * leaving. Browsers without a built-in barcode reader (Safari, Firefox) show
 * only the typed field. A found product fills in the manual form below for the
 * student to check; nothing is logged until they add it.
 */
export default function BarcodeLookup({ onFound }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })
  const [scanning, setScanning] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const requestRef = useRef(null)

  const stopCamera = () => {
    clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setScanning(false)
  }
  useEffect(
    () => () => {
      clearInterval(timerRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      requestRef.current?.abort()
    },
    [],
  )

  const lookup = async (value) => {
    const barcode = normalizeBarcode(value)
    if (!barcode) {
      setState({ status: 'error', message: t('barcode.invalid') })
      document.getElementById('barcode-code')?.focus()
      return
    }
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setState({ status: 'loading', message: t('barcode.loading') })
    try {
      const { data } = await api.get(`/barcode/${barcode}`, { signal: controller.signal })
      if (controller.signal.aborted) return
      setState({
        status: 'found',
        message: t('barcode.found', { name: data.food.name }),
        food: data.food,
      })
      setCode('')
      onFound(data.food)
    } catch (error) {
      if (controller.signal.aborted) return
      setState({
        status: 'error',
        message:
          error?.status === 404
            ? t('barcode.notFound', { code: barcode })
            : error?.message || t('barcode.failed'),
      })
    }
  }

  const startCamera = async () => {
    setState({ status: 'idle', message: '' })
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats()
      const formats = FORMATS.filter((format) => supported.includes(format))
      if (!formats.length) throw new Error('unsupported')
      const detector = new window.BarcodeDetector({ formats })
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setScanning(true)
      requestAnimationFrame(() => {
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        video.play().catch(() => {})
        timerRef.current = setInterval(async () => {
          if (video.readyState < 2) return
          try {
            const [found] = await detector.detect(video)
            if (found?.rawValue && streamRef.current) {
              stopCamera()
              setCode(found.rawValue)
              lookup(found.rawValue)
            }
          } catch {
            /* a frame that cannot be read; try the next one */
          }
        }, 300)
      })
    } catch (error) {
      stopCamera()
      setState({
        status: 'error',
        message:
          error?.name === 'NotAllowedError' ? t('barcode.cameraDenied') : t('barcode.cameraFailed'),
      })
    }
  }

  return (
    <section className="log-food__barcode" aria-labelledby="barcode-heading">
      <h3 id="barcode-heading">{t('barcode.heading')}</h3>
      <form
        className="log-food__barcode-form"
        onSubmit={(event) => {
          event.preventDefault()
          lookup(code)
        }}
        noValidate
      >
        <div className="log-food__field">
          <label htmlFor="barcode-code">{t('barcode.label')}</label>
          <input
            id="barcode-code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            value={code}
            placeholder="e.g. 036000291452"
            onChange={(event) => setCode(event.target.value)}
            aria-invalid={state.status === 'error'}
            aria-describedby="barcode-status"
          />
        </div>
        <button type="submit" className="log-food__secondary" disabled={state.status === 'loading'}>
          {t('barcode.lookUp')}
        </button>
        {canScan() &&
          (scanning ? (
            <button type="button" className="log-food__secondary" onClick={stopCamera}>
              {t('barcode.stop')}
            </button>
          ) : (
            <button type="button" className="log-food__secondary" onClick={startCamera}>
              <AppIcon name="camera" size={16} /> {t('barcode.scan')}
            </button>
          ))}
      </form>
      {scanning && (
        <video
          ref={videoRef}
          className="log-food__barcode-video"
          muted
          playsInline
          aria-label={t('barcode.video')}
        />
      )}
      <p
        id="barcode-status"
        className={`log-food__barcode-status${state.status === 'error' ? ' is-error' : ''}`}
        role="status"
      >
        {state.message}
      </p>
      {state.status === 'found' && (
        <p className="log-food__barcode-credit">
          {t('barcode.credit')}{' '}
          <a href={state.food.url} target="_blank" rel="noopener noreferrer">
            {t('barcode.creditLink')}
          </a>
        </p>
      )}
    </section>
  )
}

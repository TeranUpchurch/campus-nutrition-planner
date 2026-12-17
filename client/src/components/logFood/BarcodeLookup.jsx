import { useEffect, useRef, useState } from 'react'
import AppIcon from '@/components/AppIcon'
import { normalizeBarcode } from '@shared/barcode'
import api from '@/services/api'

// UPC-E is left out: its check digit needs expanding first, and typed codes cover it.
const FORMATS = ['ean_13', 'ean_8', 'upc_a']
const canScan = () =>
  typeof window !== 'undefined' &&
  'BarcodeDetector' in window &&
  Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Scan or type a packaged food's barcode. The camera starts only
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
  // The camera prompt can stay open while the student leaves the scanner or taps
  // again. A camera that answers after that must be turned off, not left running
  // with no Stop button, and a second tap must not start a second camera.
  const mountedRef = useRef(true)
  const startingRef = useRef(false)

  const stopCamera = () => {
    clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setScanning(false)
  }
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearInterval(timerRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      requestRef.current?.abort()
    }
  }, [])

  const lookup = async (value) => {
    const barcode = normalizeBarcode(value)
    if (!barcode) {
      setState({
        status: 'error',
        message: 'Check the number: barcodes have 8, 12, 13 or 14 digits.',
      })
      document.getElementById('barcode-code')?.focus()
      return
    }
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setState({ status: 'loading', message: 'Looking up the barcode…' })
    try {
      const { data } = await api.get(`/barcode/${barcode}`, { signal: controller.signal })
      if (controller.signal.aborted) return
      setState({
        status: 'found',
        message: `Found ${data.food.name}. Check the amounts below against the label, then add it.`,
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
            ? `No nutrition facts found for ${barcode}. You can enter the food below.`
            : error?.message || 'The barcode could not be looked up. You can enter the food below.',
      })
    }
  }

  const startCamera = async () => {
    if (startingRef.current || streamRef.current) return
    startingRef.current = true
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
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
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
      if (!mountedRef.current) return
      stopCamera()
      setState({
        status: 'error',
        message:
          error?.name === 'NotAllowedError'
            ? 'Camera access was not allowed. You can type the barcode number instead.'
            : 'The camera could not be started. You can type the barcode number instead.',
      })
    } finally {
      startingRef.current = false
    }
  }

  return (
    <section className="log-food__barcode" aria-labelledby="barcode-heading">
      <h3 id="barcode-heading">{'Packaged food? Use its barcode'}</h3>
      <form
        className="log-food__barcode-form"
        onSubmit={(event) => {
          event.preventDefault()
          lookup(code)
        }}
        noValidate
      >
        <div className="log-food__field">
          <label htmlFor="barcode-code">{'Barcode number'}</label>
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
          {'Look up'}
        </button>
        {canScan() &&
          (scanning ? (
            <button type="button" className="log-food__secondary" onClick={stopCamera}>
              {'Stop camera'}
            </button>
          ) : (
            <button type="button" className="log-food__secondary" onClick={startCamera}>
              <AppIcon name="camera" size={16} /> {'Scan with camera'}
            </button>
          ))}
      </form>
      {scanning && (
        <video
          ref={videoRef}
          className="log-food__barcode-video"
          muted
          playsInline
          aria-label={'Camera view. Hold the barcode inside the frame.'}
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
          {
            'Product data from Open Food Facts (ODbL), added by volunteers and sometimes incomplete.'
          }{' '}
          <a href={state.food.url} target="_blank" rel="noopener noreferrer">
            {'View the product (opens in a new tab)'}
          </a>
        </p>
      )}
    </section>
  )
}

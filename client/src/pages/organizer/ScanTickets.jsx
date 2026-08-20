import { useState, useEffect, useRef } from 'react';
import { FiCheckCircle, FiXCircle, FiCamera, FiCameraOff, FiUser } from 'react-icons/fi';
import { Spinner } from '@/components/Loader';
import { ticketService } from '@/services/user.service';

/**
 * Ticket check-in.
 *
 * Uses the browser's built-in BarcodeDetector where available, and falls back
 * to pasting the token by hand. A camera-based scanner is genuinely useful at
 * a door, but a venue with no HTTPS, a denied permission or an older browser
 * still needs a way in — so manual entry is always available, not a hidden
 * fallback.
 */
export default function ScanTickets() {
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const loopRef = useRef(null);
  // Guards against the same code being submitted on consecutive frames.
  const lastScanned = useRef('');

  const supportsCamera =
    typeof window !== 'undefined' &&
    'BarcodeDetector' in window &&
    navigator.mediaDevices?.getUserMedia;

  useEffect(() => { document.title = 'Scan tickets — EventHub'; }, []);

  // Release the camera on unmount, or the indicator light stays on.
  useEffect(() => () => stopCamera(), []);

  function stopCamera() {
    clearTimeout(loopRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }

  const submit = async (token) => {
    if (!token || busy) return;

    setBusy(true);
    try {
      const data = await ticketService.verify(token);
      setResult({ ok: true, ...data });
      setHistory((h) => [{ ok: true, ...data.booking, at: new Date() }, ...h].slice(0, 20));
      setManual('');
    } catch (err) {
      setResult({ ok: false, message: err.friendlyMessage, code: err.errorCode });
      setHistory((h) => [{ ok: false, message: err.friendlyMessage, at: new Date() }, ...h].slice(0, 20));
    } finally {
      setBusy(false);
      // Allow the same ticket to be re-presented after a moment.
      setTimeout(() => { lastScanned.current = ''; }, 2500);
    }
  };

  const startCamera = async () => {
    setCameraError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setScanning(true);

      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;

        try {
          const codes = await detector.detect(videoRef.current);
          const value = codes[0]?.rawValue;

          if (value && value !== lastScanned.current) {
            lastScanned.current = value;
            await submit(value);
          }
        } catch {
          // A dropped frame isn't worth surfacing; keep scanning.
        }

        loopRef.current = setTimeout(tick, 400);
      };

      tick();
    } catch (err) {
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Enter the code manually below.'
          : `Could not start the camera: ${err.message}`,
      );
      setScanning(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl">Scan tickets</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Check attendees in at the door. Each ticket works once.
        </p>
      </header>

      <div className="card">
        {supportsCamera ? (
          <>
            <div className="relative mb-4 overflow-hidden rounded-xl bg-black" style={{ aspectRatio: '4/3' }}>
              <video ref={videoRef} playsInline muted className="size-full object-cover" />

              {!scanning && (
                <div className="absolute inset-0 grid place-items-center text-white/60">
                  <FiCameraOff className="size-10" aria-hidden="true" />
                </div>
              )}

              {scanning && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="size-48 rounded-2xl border-4 border-white/70" />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={scanning ? stopCamera : startCamera}
              className={scanning ? 'btn-outline w-full' : 'btn-primary w-full'}
            >
              <FiCamera className="size-4" aria-hidden="true" />
              {scanning ? 'Stop camera' : 'Start camera'}
            </button>
          </>
        ) : (
          <p className="mb-4 rounded-xl bg-warning-500/10 p-3 text-sm text-warning-500">
            This browser can’t scan QR codes natively. Enter the ticket code manually below —
            Chrome on Android and desktop supports scanning.
          </p>
        )}

        {cameraError && (
          <p role="alert" className="mt-3 rounded-xl bg-danger-500/10 p-3 text-sm text-danger-500">
            {cameraError}
          </p>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); submit(manual.trim()); }}
          className="mt-4 border-t border-slate-200 pt-4 dark:border-white/10"
        >
          <label htmlFor="manual-token" className="label">Or enter the ticket code</label>
          <div className="flex gap-2">
            <input
              id="manual-token" value={manual} onChange={(e) => setManual(e.target.value)}
              placeholder="Paste the QR contents" className="input font-mono text-xs"
            />
            <button type="submit" disabled={busy || !manual.trim()} className="btn-primary shrink-0">
              {busy ? <Spinner size="sm" className="border-white" /> : 'Check in'}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div
          role="status"
          className={`card border-2 ${result.ok ? 'border-success-500' : 'border-danger-500'}`}
        >
          {result.ok ? (
            <>
              <div className="mb-3 flex items-center gap-3 text-success-500">
                <FiCheckCircle className="size-8 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-lg font-semibold">Admitted</p>
                  <p className="text-sm">{result.booking.quantity} ticket(s)</p>
                </div>
              </div>

              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Attendee</dt>
                  <dd className="font-medium">{result.booking.user?.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Event</dt>
                  <dd className="font-medium">{result.booking.event?.title}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Ticket</dt>
                  <dd className="font-mono text-xs">{result.booking.ticketId}</dd>
                </div>
              </dl>
            </>
          ) : (
            <div className="flex items-center gap-3 text-danger-500">
              <FiXCircle className="size-8 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold">Refused</p>
                <p className="text-sm">{result.message}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-lg">Recent scans</h2>
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {history.map((h, i) => (
              <li key={i} className="flex items-center gap-3 py-2 text-sm">
                {h.ok
                  ? <FiCheckCircle className="size-4 shrink-0 text-success-500" aria-hidden="true" />
                  : <FiXCircle className="size-4 shrink-0 text-danger-500" aria-hidden="true" />}

                <span className="min-w-0 flex-1 truncate">
                  {h.ok
                    ? <><FiUser className="mr-1 inline size-3" aria-hidden="true" />{h.user?.name} · {h.quantity} ticket(s)</>
                    : h.message}
                </span>

                <span className="shrink-0 text-xs text-slate-400">
                  {h.at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

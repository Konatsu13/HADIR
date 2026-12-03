import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Camera,
    CameraOff,
    LoaderCircle,
    QrCode,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props = { team: { name: string; slug: string } };
type BarcodeResult = { rawValue: string };
type BarcodeDetectorInstance = {
    detect: (source: HTMLVideoElement) => Promise<BarcodeResult[]>;
};
type BarcodeDetectorConstructor = new (options: {
    formats: string[];
}) => BarcodeDetectorInstance;

function csrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? ''
    );
}

export default function AttendanceScanPage({ team }: Props) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const scannedRef = useRef(false);
    const [message, setMessage] = useState(
        'Siapkan QR sesi dari guru, lalu pindai untuk mencatat kehadiran.',
    );
    const [busy, setBusy] = useState(false);
    const [cameraOn, setCameraOn] = useState(false);
    const [token, setToken] = useState('');

    async function submitToken(value: string): Promise<void> {
        const trimmedToken = value.trim();
        if (!trimmedToken || scannedRef.current) return;

        scannedRef.current = true;
        setBusy(true);
        setMessage('Memeriksa QR…');

        try {
            const response = await fetch(
                `/${encodeURIComponent(team.slug)}/hadir/api/attendance/scan`,
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: JSON.stringify({ token: trimmedToken }),
                },
            );
            const payload = (await response.json().catch(() => ({}))) as {
                message?: string;
                errors?: Record<string, string[]>;
                data?: {
                    session_type_label?: string;
                    class_name?: string;
                    subject_name?: string | null;
                    late_minutes?: number;
                };
            };
            if (!response.ok) {
                throw new Error(
                    payload.errors?.token?.[0] ??
                        payload.message ??
                        'QR tidak dapat digunakan.',
                );
            }

            const detail = payload.data
                ? ` (${payload.data.session_type_label ?? 'Sesi'} · ${payload.data.class_name ?? ''}${payload.data.late_minutes ? ` · Terlambat ${payload.data.late_minutes} mnt` : ''})`
                : '';
            setMessage(
                (payload.message ?? 'Presensi berhasil tercatat.') + detail,
            );
            window.history.replaceState(null, '', window.location.pathname);
        } catch (error) {
            scannedRef.current = false;
            setMessage(
                error instanceof Error
                    ? error.message
                    : 'Presensi belum berhasil.',
            );
        } finally {
            setBusy(false);
            stopCamera();
        }
    }

    function stopCamera(): void {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraOn(false);
    }

    async function startCamera(): Promise<void> {
        setMessage('Meminta akses kamera untuk memindai QR…');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false,
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }
            setCameraOn(true);
        } catch {
            setMessage(
                'Kamera tidak tersedia atau izin belum diberikan. Pindai QR dengan aplikasi kamera perangkat.',
            );
        }
    }

    useEffect(() => {
        const hashToken = window.location.hash.slice(1);
        if (hashToken) {
            setToken(hashToken);
            void submitToken(hashToken);
        }

        return () => {
            streamRef.current?.getTracks().forEach((track) => track.stop());
        };
    }, []);

    useEffect(() => {
        if (!cameraOn || !videoRef.current) return;
        const Constructor = (
            window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        if (!Constructor) {
            setMessage(
                'Pemindaian QR langsung belum didukung oleh browser ini. Gunakan aplikasi kamera perangkat.',
            );
            stopCamera();

            return;
        }

        const detector = new Constructor({ formats: ['qr_code'] });
        let active = true;
        const timer = window.setInterval(async () => {
            const video = videoRef.current;
            if (
                !active ||
                !video ||
                video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
            )
                return;

            try {
                const [code] = await detector.detect(video);
                if (!code?.rawValue) return;
                const scanned = new URL(code.rawValue, window.location.origin);
                const scannedToken = scanned.hash.slice(1) || code.rawValue;
                active = false;
                window.clearInterval(timer);
                setToken(scannedToken);
                await submitToken(scannedToken);
            } catch {
                setMessage(
                    'QR belum terbaca. Arahkan kamera ke kode lalu coba lagi.',
                );
            }
        }, 500);

        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [cameraOn]);

    return (
        <>
            <Head title="Scan presensi" />
            <main className="grid min-h-screen place-items-center bg-[#f8f8fd] p-4 text-[#1b1b23]">
                <section className="w-full max-w-md rounded-3xl border border-[#f0eff6] bg-white p-6 shadow-sm sm:p-8">
                    <div className="flex items-center justify-between gap-2">
                        <a
                            className="text-sm font-bold text-[#0084ff]"
                            href="/"
                        >
                            HADIR
                        </a>
                        <Link
                            href="/hadir/student"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0084ff] hover:underline"
                        >
                            <ArrowLeft className="size-3.5" /> Portal Murid
                        </Link>
                    </div>
                    <h1 className="mt-4 text-2xl font-bold">
                        Presensi {team.name}
                    </h1>
                    <p className="mt-2 text-sm leading-6 text-[#5e5d67]">
                        {message}
                    </p>
                    {cameraOn && (
                        <video
                            className="mt-5 aspect-video w-full rounded-2xl bg-black object-cover"
                            ref={videoRef}
                            playsInline
                            muted
                            aria-label="Kamera untuk scan QR presensi"
                        />
                    )}
                    <div className="mt-5 grid gap-2">
                        {!cameraOn ? (
                            <Button
                                onClick={() => void startCamera()}
                                disabled={busy}
                            >
                                {busy ? (
                                    <LoaderCircle className="size-4 animate-spin" />
                                ) : (
                                    <Camera className="size-4" />
                                )}
                                Aktifkan kamera untuk scan QR
                            </Button>
                        ) : (
                            <Button variant="outline" onClick={stopCamera}>
                                <CameraOff className="size-4" />
                                Matikan kamera
                            </Button>
                        )}
                        {token && !busy && (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    scannedRef.current = false;
                                    void submitToken(token);
                                }}
                            >
                                <QrCode className="size-4" />
                                Coba QR lagi
                            </Button>
                        )}
                    </div>
                    <form
                        className="mt-4 flex gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            scannedRef.current = false;
                            const raw = token.trim();
                            const hashIdx = raw.indexOf('#');
                            const extracted =
                                hashIdx >= 0 ? raw.slice(hashIdx + 1) : raw;
                            void submitToken(extracted);
                        }}
                    >
                        <Input
                            placeholder="Atau tempel URL / token QR..."
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                        />
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={busy || !token.trim()}
                        >
                            Kirim
                        </Button>
                    </form>
                    <p className="mt-5 rounded-xl bg-[#e8f7ff] p-3 text-sm text-[#0066c5]">
                        Fitur Pengenalan Wajah Akan Segera Hadir
                    </p>
                    <p className="mt-2 text-xs leading-5 text-[#5e5d67]">
                        Kamera hanya digunakan untuk membaca QR setelah kamu
                        menekan tombol. Video tidak disimpan atau dikirim ke
                        server.
                    </p>
                </section>
            </main>
        </>
    );
}

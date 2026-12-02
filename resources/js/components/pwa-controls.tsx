import { Bell, BellOff, Download, Share } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

type BrowserInstallPrompt = Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{
        outcome: 'accepted' | 'dismissed';
        platform: string;
    }>;
};

type BrowserPushSubscription = PushSubscriptionJSON & {
    endpoint: string;
    keys: { p256dh: string; auth: string };
};

type PageData = {
    auth?: { user?: { id: number } | null };
    currentTeam?: { slug?: string } | null;
    team?: { slug?: string } | null;
};

function csrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? ''
    );
}

function decodeApplicationServerKey(key: string): Uint8Array {
    const normalized = key.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');

    return Uint8Array.from(atob(padded), (character) =>
        character.charCodeAt(0),
    );
}

async function pushRequest<T>(
    url: string,
    method = 'GET',
    body?: unknown,
): Promise<T> {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as {
        data?: T;
        message?: string;
    };

    if (!response.ok) {
        throw new Error(
            payload.message ?? 'Pengaturan notifikasi belum berhasil.',
        );
    }

    return payload.data as T;
}

export default function PwaControls() {
    const [pageData, setPageData] = useState<PageData>({});
    const teamSlug = pageData.team?.slug ?? pageData.currentTeam?.slug;
    const pushUrl = teamSlug
        ? `/${encodeURIComponent(teamSlug)}/hadir/api/push`
        : null;
    const isAuthenticated = Boolean(pageData.auth?.user);
    const [installPrompt, setInstallPrompt] =
        useState<BrowserInstallPrompt | null>(null);
    const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
    const [pushSubscription, setPushSubscription] =
        useState<PushSubscription | null>(null);
    const [pushSupported, setPushSupported] = useState(false);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const serializedPage = document.getElementById('app')?.dataset.page;

        if (!serializedPage) return;

        try {
            const initialPage = JSON.parse(serializedPage) as {
                props?: PageData;
            };

            setPageData(initialPage.props ?? {});
        } catch {
            setPageData({});
        }
    }, []);

    useEffect(() => {
        setPushSupported(
            !import.meta.env.DEV &&
                isAuthenticated &&
                Boolean(pushUrl) &&
                'Notification' in window &&
                'PushManager' in window &&
                'serviceWorker' in navigator,
        );
    }, [isAuthenticated, pushUrl]);

    useEffect(() => {
        if (import.meta.env.DEV) return;
        if (!('serviceWorker' in navigator)) return;

        void navigator.serviceWorker
            .register('/sw.js', { scope: '/' })
            .catch(() => {
                setMessage('PWA belum dapat diaktifkan di browser ini.');
            });

        const rememberInstallPrompt = (event: Event) => {
            event.preventDefault();
            setInstallPrompt(event as BrowserInstallPrompt);
        };
        const clearInstallPrompt = () => setInstallPrompt(null);
        const userAgent = navigator.userAgent;
        const isSafariOnIos =
            /iPhone|iPad|iPod/.test(userAgent) &&
            /Safari/.test(userAgent) &&
            !/CriOS|FxiOS|EdgiOS/.test(userAgent) &&
            !(navigator as Navigator & { standalone?: boolean }).standalone;

        setShowIosInstallGuide(isSafariOnIos);

        window.addEventListener('beforeinstallprompt', rememberInstallPrompt);
        window.addEventListener('appinstalled', clearInstallPrompt);

        return () => {
            window.removeEventListener(
                'beforeinstallprompt',
                rememberInstallPrompt,
            );
            window.removeEventListener('appinstalled', clearInstallPrompt);
        };
    }, []);

    useEffect(() => {
        if (
            !isAuthenticated ||
            !pushUrl ||
            !('serviceWorker' in navigator) ||
            !('PushManager' in window)
        ) {
            return;
        }

        let active = true;
        void navigator.serviceWorker.ready
            .then((registration) => registration.pushManager.getSubscription())
            .then((subscription) => {
                if (active) setPushSubscription(subscription);
            })
            .catch(() => undefined);

        return () => {
            active = false;
        };
    }, [isAuthenticated, pushUrl]);

    async function installApp(): Promise<void> {
        if (!installPrompt) return;

        await installPrompt.prompt();
        await installPrompt.userChoice;
        setInstallPrompt(null);
    }

    async function togglePush(): Promise<void> {
        if (!pushUrl || busy) return;

        setBusy(true);
        setMessage('');

        try {
            const registration = await navigator.serviceWorker.ready;

            if (pushSubscription) {
                await pushRequest(`${pushUrl}/subscriptions`, 'DELETE', {
                    endpoint: pushSubscription.endpoint,
                });
                await pushSubscription.unsubscribe();
                setPushSubscription(null);
                setMessage('Notifikasi dinonaktifkan pada perangkat ini.');

                return;
            }

            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                throw new Error('Izin notifikasi belum diberikan di browser.');
            }

            const keyData = await pushRequest<{ public_key: string }>(
                `${pushUrl}/public-key`,
            );
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: decodeApplicationServerKey(
                    keyData.public_key,
                ) as BufferSource,
            });
            const jsonSubscription =
                subscription.toJSON() as BrowserPushSubscription;

            try {
                await pushRequest(
                    `${pushUrl}/subscriptions`,
                    'POST',
                    jsonSubscription,
                );
                setPushSubscription(subscription);
                setMessage('Notifikasi aktif pada perangkat ini.');
            } catch (error) {
                await subscription.unsubscribe();
                throw error;
            }
        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : 'Notifikasi belum dapat diaktifkan.',
            );
        } finally {
            setBusy(false);
        }
    }

    if (!installPrompt && !showIosInstallGuide && !pushSupported && !message)
        return null;

    return (
        <aside className="fixed right-4 bottom-4 z-[60] flex max-w-[calc(100%-2rem)] flex-col items-end gap-2 sm:right-6 sm:bottom-6">
            {message && (
                <p
                    aria-live="polite"
                    className="max-w-sm rounded-xl border bg-background px-3 py-2 text-xs text-muted-foreground shadow-lg"
                >
                    {message}
                </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
                {installPrompt && (
                    <Button size="sm" onClick={() => void installApp()}>
                        <Download className="size-4" />
                        Pasang HADIR
                    </Button>
                )}
                {showIosInstallGuide && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                            setMessage(
                                'Di Safari, ketuk Bagikan lalu pilih “Tambahkan ke Layar Utama”.',
                            )
                        }
                    >
                        <Share className="size-4" />
                        Cara pasang
                    </Button>
                )}
                {pushSupported && (
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void togglePush()}
                    >
                        {pushSubscription ? (
                            <BellOff className="size-4" />
                        ) : (
                            <Bell className="size-4" />
                        )}
                        {pushSubscription
                            ? 'Matikan notifikasi'
                            : 'Aktifkan notifikasi'}
                    </Button>
                )}
            </div>
        </aside>
    );
}

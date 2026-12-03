import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiRequest, type HadirNotificationItem } from './hadir-api';

type Props = {
    baseUrl: string;
    initialItems: HadirNotificationItem[];
    initialUnreadCount: number;
};

export default function NotificationsPanel({
    baseUrl,
    initialItems,
    initialUnreadCount,
}: Props) {
    const [items, setItems] = useState<HadirNotificationItem[]>(initialItems);
    const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
    const [busy, setBusy] = useState(false);

    async function markRead(id: number): Promise<void> {
        setBusy(true);
        try {
            await apiRequest(`${baseUrl}/notifications/${id}/read`, 'POST');
            setItems((prev) =>
                prev.map((item) =>
                    item.id === id
                        ? { ...item, read_at: new Date().toISOString() }
                        : item,
                ),
            );
            setUnreadCount((c) => Math.max(0, c - 1));
        } finally {
            setBusy(false);
        }
    }

    async function markAllRead(): Promise<void> {
        setBusy(true);
        try {
            await apiRequest(`${baseUrl}/notifications/read-all`, 'POST');
            setItems((prev) =>
                prev.map((item) => ({
                    ...item,
                    read_at: item.read_at ?? new Date().toISOString(),
                })),
            );
            setUnreadCount(0);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="rounded-2xl border border-[#f0eff6] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Bell className="size-4 text-[#0084ff]" />
                    <h3 className="text-sm font-semibold">
                        Notifikasi ({unreadCount} belum dibaca)
                    </h3>
                </div>
                {unreadCount > 0 && (
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void markAllRead()}
                    >
                        <CheckCheck className="size-3.5" /> Tandai semua dibaca
                    </Button>
                )}
            </div>

            <div className="mt-3 divide-y divide-[#f0eff6]">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className={`flex flex-wrap items-start justify-between gap-2 py-2.5 text-sm ${
                            item.read_at ? 'opacity-70' : ''
                        }`}
                    >
                        <div>
                            <p className="font-medium text-[#1b1b23]">
                                {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[#5e5d67]">
                                {item.body}
                            </p>
                            <p className="mt-1 text-[11px] text-[#5e5d67]">
                                {new Date(item.created_at).toLocaleString(
                                    'id-ID',
                                )}
                            </p>
                        </div>
                        {!item.read_at && (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void markRead(item.id)}
                            >
                                Dibaca
                            </Button>
                        )}
                    </div>
                ))}
                {items.length === 0 && (
                    <p className="py-4 text-center text-xs text-[#5e5d67]">
                        Belum ada notifikasi.
                    </p>
                )}
            </div>
        </div>
    );
}

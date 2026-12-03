import {
    AlertTriangle,
    Code2,
    LoaderCircle,
    Send,
    Sparkles,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest, type AiConfig, type AiProviderKey } from './hadir-api';

type AiQueryResult = {
    provider: string;
    provider_key: AiProviderKey;
    model: string;
    question: string;
    answer: string;
    sql: string;
    query_plan: Record<string, unknown>;
    rows: Record<string, unknown>[];
    row_count: number;
};

type AiHistoryLog = {
    id: number;
    provider: string;
    model: string | null;
    question: string;
    compiled_sql: string | null;
    row_count: number;
    status: string;
    error_message: string | null;
    duration_ms: number;
    created_at: string;
};

type Props = {
    baseUrl: string;
    aiConfig: AiConfig;
};

const sampleQuestions = [
    'Berapa jumlah siswa aktif di sekolah ini?',
    'Berapa siswa yang hadir hari ini?',
    'Siapa saja siswa yang memiliki absensi Alpa?',
    'Tampilkan rekap absensi berdasarkan kelas',
    'Siapa siswa dengan keterlambatan terbanyak?',
];

export default function AiAssistantPanel({ baseUrl, aiConfig }: Props) {
    const [provider, setProvider] = useState<AiProviderKey>(
        aiConfig.defaultProvider === 'groq' ? 'groq' : 'gemini',
    );
    const [question, setQuestion] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<AiQueryResult | null>(null);
    const [showSql, setShowSql] = useState(true);
    const [history, setHistory] = useState<AiHistoryLog[]>([]);

    async function loadHistory(): Promise<void> {
        try {
            const res = await apiRequest<{ data: AiHistoryLog[] }>(
                `${baseUrl}/ai/history`,
            );
            setHistory(res.data);
        } catch {
            // Non-blocking
        }
    }

    useEffect(() => {
        void loadHistory();
    }, [baseUrl]);

    async function submitQuestion(
        event?: FormEvent<HTMLFormElement>,
        overrideQuestion?: string,
    ): Promise<void> {
        event?.preventDefault();
        const q = (overrideQuestion ?? question).trim();
        if (q.length < 3) {
            setError('Masukkan pertanyaan minimal 3 karakter.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const res = await apiRequest<{ data: AiQueryResult }>(
                `${baseUrl}/ai/query`,
                'POST',
                {
                    question: q,
                    provider,
                },
            );
            setResult(res.data);
            await loadHistory();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal memproses pertanyaan AI.',
            );
            await loadHistory();
        } finally {
            setLoading(false);
        }
    }

    const activeProviderInfo = aiConfig.providers[provider];

    return (
        <section className="mt-5 space-y-5">
            <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <Sparkles className="mt-0.5 size-5 text-[#0084ff]" />
                        <div>
                            <h2 className="font-semibold">
                                AI Assistant · NL2SQL Read-Only
                            </h2>
                            <p className="mt-1 text-sm text-[#5e5d67]">
                                Ajukan pertanyaan bahasa natural tentang siswa,
                                kelas, jadwal, dan kehadiran. Query disusun via
                                Query Builder tervalidasi (SELECT only &amp;
                                tenant-scoped).
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {(['groq', 'gemini'] as const).map((key) => {
                            const meta = aiConfig.providers[key];
                            const active = provider === key;

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setProvider(key)}
                                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                                        active
                                            ? 'border-[#0084ff] bg-[#e8f7ff] text-[#0075e5]'
                                            : 'border-[#f0eff6] bg-[#f8f8fd] text-[#5e5d67]'
                                    }`}
                                >
                                    <p className="font-semibold uppercase">
                                        {key}
                                    </p>
                                    <p className="mt-0.5">
                                        {meta.configured
                                            ? `Siap · ${meta.model}`
                                            : 'API Key belum diatur'}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {!activeProviderInfo.configured && (
                    <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <div>
                            <p className="font-semibold">
                                Provider {provider.toUpperCase()} belum
                                dikonfigurasi di server.
                            </p>
                            <p className="mt-1 text-xs">
                                Tambahkan{' '}
                                <code>
                                    {provider === 'groq'
                                        ? 'GROQ_API_KEY'
                                        : 'GEMINI_API_KEY'}
                                </code>{' '}
                                pada file <code>.env</code> server untuk
                                mengaktifkan provider ini.
                            </p>
                        </div>
                    </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                    {sampleQuestions.map((sample) => (
                        <button
                            key={sample}
                            type="button"
                            onClick={() => {
                                setQuestion(sample);
                                void submitQuestion(undefined, sample);
                            }}
                            disabled={loading}
                            className="rounded-full border border-[#f0eff6] bg-[#f8f8fd] px-3 py-1.5 text-xs text-[#5e5d67] hover:border-[#0084ff] hover:text-[#0084ff]"
                        >
                            {sample}
                        </button>
                    ))}
                </div>

                <form
                    className="mt-4 flex flex-wrap gap-2"
                    onSubmit={(e) => void submitQuestion(e)}
                >
                    <Input
                        className="min-w-[240px] flex-1"
                        placeholder="Contoh: Berapa persentase kehadiran kelas 8A?"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        required
                    />
                    <Button type="submit" disabled={loading}>
                        {loading ? (
                            <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                            <Send className="size-4" />
                        )}
                        Tanya {provider.toUpperCase()}
                    </Button>
                </form>

                {error && (
                    <p
                        role="alert"
                        className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                        {error}
                    </p>
                )}

                {result && (
                    <div className="mt-5 space-y-4">
                        <div className="rounded-2xl border border-[#d6ebff] bg-[#f4faff] p-4">
                            <p className="text-xs font-semibold text-[#0075e5]">
                                {result.provider} · {result.model} ·{' '}
                                {result.row_count} baris data aktual
                            </p>
                            <p className="mt-2 text-sm leading-6 whitespace-pre-wrap text-[#1b1b23]">
                                {result.answer}
                            </p>
                        </div>

                        {result.rows.length > 0 && (
                            <div className="overflow-x-auto rounded-xl border border-[#f0eff6]">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-[#f8f8fd] text-[#5e5d67] uppercase">
                                        <tr>
                                            {Object.keys(result.rows[0]).map(
                                                (col) => (
                                                    <th
                                                        key={col}
                                                        className="px-3 py-2"
                                                    >
                                                        {col}
                                                    </th>
                                                ),
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#f0eff6]">
                                        {result.rows.map((row, idx) => (
                                            <tr key={idx}>
                                                {Object.values(row).map(
                                                    (val, cIdx) => (
                                                        <td
                                                            key={cIdx}
                                                            className="px-3 py-2"
                                                        >
                                                            {val === null ||
                                                            val === undefined
                                                                ? '—'
                                                                : String(val)}
                                                        </td>
                                                    ),
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="rounded-2xl border border-[#f0eff6] bg-[#f8f8fd] p-4">
                            <button
                                type="button"
                                className="flex items-center gap-2 text-xs font-semibold text-[#1b1b23]"
                                onClick={() => setShowSql((prev) => !prev)}
                            >
                                <Code2 className="size-4 text-[#0084ff]" />
                                {showSql
                                    ? 'Sembunyikan SQL & Query Plan'
                                    : 'Tampilkan SQL & Query Plan'}
                            </button>
                            {showSql && (
                                <div className="mt-3 space-y-2">
                                    <pre className="overflow-x-auto rounded-xl bg-[#1b1b23] p-3 text-xs text-slate-100">
                                        {result.sql}
                                    </pre>
                                    <pre className="overflow-x-auto rounded-xl border bg-white p-3 text-xs text-[#5e5d67]">
                                        {JSON.stringify(
                                            result.query_plan,
                                            null,
                                            2,
                                        )}
                                    </pre>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {history.length > 0 && (
                <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                    <h3 className="text-sm font-semibold">
                        Riwayat Pertanyaan AI Terbaru
                    </h3>
                    <div className="mt-3 divide-y divide-[#f0eff6]">
                        {history.slice(0, 8).map((item) => (
                            <div key={item.id} className="py-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium text-[#1b1b23]">
                                        {item.question}
                                    </span>
                                    <span className="text-[#5e5d67]">
                                        {item.provider.toUpperCase()} ·{' '}
                                        {item.status} · {item.row_count} baris ·{' '}
                                        {item.duration_ms} ms
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

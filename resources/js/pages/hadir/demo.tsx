import { Head } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    ClipboardCheck,
    Eye,
    EyeOff,
    Filter,
    LogOut,
    Menu,
    Plus,
    Search,
    Settings,
    SlidersHorizontal,
    UsersRound,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    initialDemoClasses,
    initialDemoUsers,
    type DemoClass,
    type DemoUser,
    type DemoUserRole,
    type DemoUserStatus,
} from '@/mocks/hadir-demo';
import {
    createDemoClass,
    createDemoUser,
    filterDemoClasses,
    filterDemoUsers,
    removeDemoClass,
    removeDemoUser,
    type DemoClassStatusFilter,
    type DemoClassInput,
    type DemoUserInput,
    updateDemoClass,
    updateDemoUser,
} from '@/services/hadir-demo-service';
import { cn } from '@/lib/utils';

type Screen = 'dashboard' | 'users' | 'classes' | 'login' | 'register';
type UserRoleFilter = DemoUserRole | 'Semua peran';
type UserStatusFilter = DemoUserStatus | 'Semua status';

const navigationItems = [
    { id: 'dashboard', label: 'Ringkasan' },
    { id: 'users', label: 'Pengguna' },
    { id: 'classes', label: 'Kelas' },
] as const;

const roleOptions: DemoUserRole[] = ['Admin', 'Guru', 'Siswa', 'Orang Tua'];

const attendancePreview = [
    { day: 'Sen', value: 68 },
    { day: 'Sel', value: 86 },
    { day: 'Rab', value: 77 },
    { day: 'Kam', value: 94 },
    { day: 'Jum', value: 73 },
    { day: 'Sab', value: 44 },
    { day: 'Min', value: 18 },
];

function readScreenFromHash(): Screen {
    const screen = window.location.hash.replace('#/', '') as Screen;

    return ['dashboard', 'users', 'classes', 'login', 'register'].includes(
        screen,
    )
        ? screen
        : 'dashboard';
}

function initials(name: string): string {
    return name
        .split(' ')
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase();
}

function formValue(formData: FormData, name: string, fallback = ''): string {
    const value = formData.get(name);

    return typeof value === 'string' ? value : fallback;
}

export default function HadirDemo() {
    const [screen, setScreen] = useState<Screen>(readScreenFromHash);
    const [users, setUsers] = useState(initialDemoUsers);
    const [classes, setClasses] = useState(initialDemoClasses);
    const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
    const [userSearch, setUserSearch] = useState('');
    const [userRoleFilter, setUserRoleFilter] =
        useState<UserRoleFilter>('Semua peran');
    const [userStatusFilter, setUserStatusFilter] =
        useState<UserStatusFilter>('Semua status');
    const [classSearch, setClassSearch] = useState('');
    const [classStatusFilter, setClassStatusFilter] =
        useState<DemoClassStatusFilter>('Semua status');
    const [userDialogOpen, setUserDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<DemoUser | null>(null);
    const [newUserRole, setNewUserRole] = useState<DemoUserRole>('Siswa');
    const [userDetails, setUserDetails] = useState<DemoUser | null>(null);
    const [classDialogOpen, setClassDialogOpen] = useState(false);
    const [editingClass, setEditingClass] = useState<DemoClass | null>(null);
    const [classDetails, setClassDetails] = useState<DemoClass | null>(null);

    useEffect(() => {
        const syncScreen = () => setScreen(readScreenFromHash());
        window.addEventListener('hashchange', syncScreen);

        return () => window.removeEventListener('hashchange', syncScreen);
    }, []);

    const filteredUsers = useMemo(
        () =>
            filterDemoUsers(
                users,
                userSearch,
                userRoleFilter,
                userStatusFilter,
            ),
        [users, userSearch, userRoleFilter, userStatusFilter],
    );
    const filteredClasses = useMemo(
        () => filterDemoClasses(classes, classSearch, classStatusFilter),
        [classes, classSearch, classStatusFilter],
    );

    function navigate(nextScreen: Screen) {
        window.location.hash = `/${nextScreen}`;
        setMobileNavigationOpen(false);
    }

    function openNewUser(role: DemoUserRole = 'Siswa') {
        setEditingUser(null);
        setNewUserRole(role);
        setUserDialogOpen(true);
    }

    function openEditUser(user: DemoUser) {
        setEditingUser(user);
        setUserDialogOpen(true);
    }

    function saveUser(input: DemoUserInput) {
        if (editingUser) {
            setUsers((currentUsers) =>
                updateDemoUser(currentUsers, editingUser.id, input),
            );
            toast.success('Perubahan pengguna diperbarui di demo ini.');
        } else {
            setUsers((currentUsers) => [
                createDemoUser(input),
                ...currentUsers,
            ]);
            toast.success('Pengguna ditambahkan ke demo ini.');
        }
        setUserDialogOpen(false);
    }

    function removeUser(user: DemoUser) {
        if (window.confirm(`Hapus ${user.name} dari daftar demo?`)) {
            setUsers((currentUsers) => removeDemoUser(currentUsers, user.id));
            toast.success('Pengguna dihapus dari daftar demo.');
        }
    }

    function openNewClass() {
        setEditingClass(null);
        setClassDialogOpen(true);
    }

    function openEditClass(demoClass: DemoClass) {
        setEditingClass(demoClass);
        setClassDialogOpen(true);
    }

    function saveClass(input: DemoClassInput) {
        if (editingClass) {
            setClasses((currentClasses) =>
                updateDemoClass(currentClasses, editingClass.id, input),
            );
            toast.success('Perubahan kelas diperbarui di demo ini.');
        } else {
            setClasses((currentClasses) => [
                createDemoClass(input),
                ...currentClasses,
            ]);
            toast.success('Kelas ditambahkan ke demo ini.');
        }
        setClassDialogOpen(false);
    }

    function removeClass(demoClass: DemoClass) {
        if (window.confirm(`Hapus ${demoClass.name} dari daftar demo?`)) {
            setClasses((currentClasses) =>
                removeDemoClass(currentClasses, demoClass.id),
            );
            toast.success('Kelas dihapus dari daftar demo.');
        }
    }

    if (screen === 'login' || screen === 'register') {
        return (
            <>
                <Head title={screen === 'login' ? 'Masuk' : 'Aktivasi akun'} />
                <AuthScreen screen={screen} onNavigate={navigate} />
            </>
        );
    }

    const pageTitle =
        screen === 'users'
            ? 'Data Pengguna'
            : screen === 'classes'
              ? 'Data Kelas'
              : 'Ringkasan';

    return (
        <>
            <Head title={pageTitle} />
            <div
                className="min-h-screen bg-muted/30 text-foreground"
                style={
                    {
                        '--primary': '#0084ff',
                        '--primary-foreground': '#ffffff',
                        '--background': '#f8f8fd',
                        '--foreground': '#1b1b23',
                        '--card': '#ffffff',
                        '--card-foreground': '#1b1b23',
                        '--popover': '#ffffff',
                        '--popover-foreground': '#1b1b23',
                        '--muted': '#f8f8fd',
                        '--muted-foreground': '#5e5d67',
                        '--secondary': '#e8f7ff',
                        '--secondary-foreground': '#0084ff',
                        '--accent': '#e8f7ff',
                        '--accent-foreground': '#0084ff',
                        '--border': '#f0eff6',
                        '--input': '#e3e1ec',
                        fontFamily:
                            '"Plus Jakarta Sans", "Instrument Sans", sans-serif',
                    } as React.CSSProperties
                }
            >
                <div className="mx-auto flex min-h-screen max-w-[1600px]">
                    <aside className="hidden w-[232px] shrink-0 flex-col border-r bg-card px-4 py-6 lg:flex">
                        <Brand onClick={() => navigate('dashboard')} />
                        <div className="mt-6 px-4 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                            MENU UTAMA
                        </div>
                        <nav
                            className="mt-3 flex flex-col gap-2"
                            aria-label="Menu utama"
                        >
                            {navigationItems.map((item) => (
                                <NavItem
                                    key={item.id}
                                    active={screen === item.id}
                                    label={item.label}
                                    onClick={() => navigate(item.id)}
                                />
                            ))}
                        </nav>
                        <div className="mt-auto flex flex-col gap-1 border-t pt-4">
                            <button
                                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                onClick={() =>
                                    toast.info(
                                        'Bantuan tersedia setelah integrasi backend.',
                                    )
                                }
                            >
                                <CircleHelp className="size-4" />
                                Pusat bantuan
                            </button>
                            <button
                                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                onClick={() => navigate('login')}
                            >
                                <LogOut className="size-4" />
                                Keluar dari demo
                            </button>
                        </div>
                        <div className="mt-4 flex h-16 flex-col justify-center gap-0.5 rounded-full bg-[#e8f7ff] px-3">
                            <p className="truncate text-xs font-semibold">
                                Admin Sekolah
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                                Kelola data sekolah
                            </p>
                        </div>
                    </aside>

                    {mobileNavigationOpen && (
                        <div
                            className="fixed inset-0 z-40 bg-black/30 lg:hidden"
                            onClick={() => setMobileNavigationOpen(false)}
                        >
                            <aside
                                className="flex h-full w-[min(300px,85vw)] flex-col bg-card p-5 shadow-xl"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <div className="mb-9 flex items-center justify-between">
                                    <Brand
                                        onClick={() => navigate('dashboard')}
                                    />
                                    <button
                                        aria-label="Tutup menu"
                                        className="rounded-lg p-2 hover:bg-muted"
                                        onClick={() =>
                                            setMobileNavigationOpen(false)
                                        }
                                    >
                                        <X className="size-5" />
                                    </button>
                                </div>
                                <div className="px-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                                    MENU UTAMA
                                </div>
                                <nav
                                    className="mt-3 flex flex-col gap-2"
                                    aria-label="Menu utama"
                                >
                                    {navigationItems.map((item) => (
                                        <NavItem
                                            key={item.id}
                                            active={screen === item.id}
                                            label={item.label}
                                            onClick={() => navigate(item.id)}
                                        />
                                    ))}
                                </nav>
                                <button
                                    className="mt-auto flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted-foreground hover:bg-muted"
                                    onClick={() => navigate('login')}
                                >
                                    <LogOut className="size-4" /> Keluar dari
                                    demo
                                </button>
                            </aside>
                        </div>
                    )}

                    <div className="flex min-w-0 flex-1 flex-col">
                        <header className="sticky top-0 z-20 flex h-[88px] items-center justify-between border-b bg-card px-4 sm:px-7 lg:px-10">
                            <div className="flex items-center gap-3">
                                <button
                                    className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
                                    aria-label="Buka menu"
                                    onClick={() =>
                                        setMobileNavigationOpen(true)
                                    }
                                >
                                    <Menu className="size-5" />
                                </button>
                                <div>
                                    <p className="text-xs text-muted-foreground">
                                        HADIR /{' '}
                                        {screen === 'dashboard'
                                            ? 'Admin — Overview'
                                            : `Admin — ${pageTitle}`}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 sm:gap-4">
                                <div className="flex flex-col rounded-full bg-[#e8f7ff] px-4 py-2 text-left">
                                    <span className="text-xs font-semibold">
                                        Admin Sekolah
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        Administrator
                                    </span>
                                </div>
                            </div>
                        </header>

                        <main className="w-full flex-1 px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
                            <div className="mx-auto max-w-[1200px]">
                                {screen === 'dashboard' && (
                                    <DashboardContent
                                        onAddStudent={() =>
                                            openNewUser('Siswa')
                                        }
                                        onAddTeacher={() => openNewUser('Guru')}
                                        onAddClass={openNewClass}
                                    />
                                )}
                                {screen === 'users' && (
                                    <UsersContent
                                        users={filteredUsers}
                                        totalUsers={users.length}
                                        search={userSearch}
                                        roleFilter={userRoleFilter}
                                        statusFilter={userStatusFilter}
                                        onSearch={setUserSearch}
                                        onRoleFilter={setUserRoleFilter}
                                        onStatusFilter={setUserStatusFilter}
                                        onCreate={openNewUser}
                                        onDetails={setUserDetails}
                                        onEdit={openEditUser}
                                        onDelete={removeUser}
                                    />
                                )}
                                {screen === 'classes' && (
                                    <ClassesContent
                                        classes={filteredClasses}
                                        totalClasses={classes.length}
                                        search={classSearch}
                                        statusFilter={classStatusFilter}
                                        onSearch={setClassSearch}
                                        onStatusFilter={setClassStatusFilter}
                                        onCreate={openNewClass}
                                        onDetails={setClassDetails}
                                        onEdit={openEditClass}
                                        onDelete={removeClass}
                                    />
                                )}
                                <p className="mt-8 text-center text-xs text-muted-foreground">
                                    Mode demo · Perubahan hanya tersimpan
                                    sementara di halaman ini.
                                </p>
                            </div>
                        </main>
                    </div>
                </div>
            </div>

            <UserFormDialog
                open={userDialogOpen}
                user={editingUser}
                defaultRole={newUserRole}
                onOpenChange={setUserDialogOpen}
                onSave={saveUser}
            />
            <ClassFormDialog
                open={classDialogOpen}
                demoClass={editingClass}
                teachers={users.filter((user) => user.role === 'Guru')}
                onOpenChange={setClassDialogOpen}
                onSave={saveClass}
            />
            <UserDetailsDialog
                user={userDetails}
                onOpenChange={(open) => !open && setUserDetails(null)}
            />
            <ClassDetailsDialog
                demoClass={classDetails}
                onOpenChange={(open) => !open && setClassDetails(null)}
            />
        </>
    );
}

function Brand({ onClick }: { onClick: () => void }) {
    return (
        <button
            className="flex flex-col items-start gap-0.5 rounded-xl p-2 text-left"
            onClick={onClick}
        >
            <span className="text-xl leading-7 font-bold tracking-tight text-[#0084ff]">
                HADIR
            </span>
            <span className="text-[11px] leading-[14px] text-muted-foreground">
                School Attendance
            </span>
        </button>
    );
}

function NavItem({
    active,
    label,
    onClick,
}: {
    active: boolean;
    label: string;
    onClick: () => void;
}) {
    return (
        <button
            className={cn(
                'flex h-11 items-center rounded-full px-4 text-left text-xs font-semibold tracking-[0.2px] transition',
                active
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[#5e5d67] hover:bg-[#f8f8fd] hover:text-foreground',
            )}
            aria-current={active ? 'page' : undefined}
            onClick={onClick}
        >
            {label}
        </button>
    );
}

function DashboardContent({
    onAddStudent,
    onAddTeacher,
    onAddClass,
}: {
    onAddStudent: () => void;
    onAddTeacher: () => void;
    onAddClass: () => void;
}) {
    return (
        <>
            <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">
                        Selamat datang, Admin
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Ringkasan operasional kehadiran sekolah.
                    </p>
                </div>
            </div>

            <section
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                aria-label="Ringkasan statistik"
            >
                <SummaryCard
                    label="Total Siswa"
                    value="1.248"
                    note="Data simulasi"
                />
                <SummaryCard
                    label="Total Guru"
                    value="87"
                    note="Data simulasi"
                />
                <SummaryCard
                    label="Total Kelas"
                    value="32"
                    note="Data simulasi"
                />
                <SummaryCard
                    label="Kehadiran Hari Ini"
                    value="92,4%"
                    note="Data simulasi"
                />
            </section>

            <section className="mt-6 grid gap-6 xl:grid-cols-[1.91fr_1fr]">
                <div className="flex h-[220px] flex-col rounded-3xl border bg-card p-5 sm:p-6">
                    <h2 className="text-sm font-semibold">
                        Grafik kehadiran berdasarkan periode
                    </h2>
                    <div className="mt-4 flex min-h-0 flex-1 items-end justify-between gap-3 rounded-2xl border border-[#e3e1ec] bg-[#f8f8fd] px-4 pt-3">
                        {attendancePreview.map((day) => (
                            <div
                                className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                                key={day.day}
                            >
                                <span className="text-[9px] text-muted-foreground">
                                    {day.value}%
                                </span>
                                <div
                                    className="w-full max-w-8 rounded-t-md bg-[#0084ff]"
                                    style={{ height: `${day.value * 0.55}px` }}
                                />
                                <span className="pb-2 text-[10px] text-muted-foreground">
                                    {day.day}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex h-[220px] flex-col gap-4 rounded-3xl border bg-card p-5 sm:p-6">
                    <p className="text-sm text-muted-foreground">
                        Belum ada aktivitas untuk ditampilkan.
                    </p>
                    <span className="w-fit rounded-full bg-[#ffead5] px-2.5 py-1 text-[11px] font-medium text-[#9a3412]">
                        Menunggu data
                    </span>
                </div>
            </section>

            <section className="mt-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold">Aksi cepat</h2>
                <div className="mt-4 flex flex-wrap gap-2.5">
                    <Button
                        className="h-10 rounded-full px-6"
                        onClick={onAddStudent}
                    >
                        Tambah Siswa
                    </Button>
                    <Button
                        variant="secondary"
                        className="h-10 rounded-full px-6 text-[#0084ff]"
                        onClick={onAddTeacher}
                    >
                        Tambah Guru
                    </Button>
                    <Button
                        variant="secondary"
                        className="h-10 rounded-full px-6 text-[#0084ff]"
                        onClick={onAddClass}
                    >
                        Tambah Kelas
                    </Button>
                </div>
            </section>
        </>
    );
}

function SummaryCard({
    label,
    value,
    note,
}: {
    label: string;
    value: string;
    note: string;
}) {
    return (
        <div className="flex h-[150px] flex-col items-start gap-2 rounded-3xl border bg-card p-6">
            <span className="text-xs font-semibold tracking-[0.2px] text-muted-foreground">
                {label}
            </span>
            <span className="text-2xl leading-8 font-bold tracking-tight text-[#0084ff]">
                {value}
            </span>
            <p className="text-xs text-muted-foreground">{note}</p>
        </div>
    );
}

function UsersContent({
    users,
    totalUsers,
    search,
    roleFilter,
    statusFilter,
    onSearch,
    onRoleFilter,
    onStatusFilter,
    onCreate,
    onDetails,
    onEdit,
    onDelete,
}: {
    users: DemoUser[];
    totalUsers: number;
    search: string;
    roleFilter: UserRoleFilter;
    statusFilter: UserStatusFilter;
    onSearch: (value: string) => void;
    onRoleFilter: (value: UserRoleFilter) => void;
    onStatusFilter: (value: UserStatusFilter) => void;
    onCreate: () => void;
    onDetails: (user: DemoUser) => void;
    onEdit: (user: DemoUser) => void;
    onDelete: (user: DemoUser) => void;
}) {
    return (
        <>
            <PageHeading
                title="Data Pengguna"
                description="Kelola akun admin, guru, siswa, dan orang tua."
                actionLabel="Tambah pengguna"
                actionIcon={Plus}
                onAction={onCreate}
            />
            <div className="mt-6 overflow-hidden rounded-3xl border bg-card shadow-sm">
                <div className="flex flex-col gap-4 border-b p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div>
                            <h2 className="font-semibold">Daftar pengguna</h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Temukan dan kelola akun dalam satu tempat.
                            </p>
                        </div>
                        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                            {users.length} dari {totalUsers} pengguna
                        </span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative min-w-0 flex-1">
                            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(event) =>
                                    onSearch(event.target.value)
                                }
                                placeholder="Cari nama, email, atau ID..."
                                className="h-10 rounded-full border-[#f0eff6] bg-[#f8f8fd] pl-9"
                                aria-label="Cari pengguna"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:flex">
                            <label className="relative">
                                <span className="sr-only">Filter peran</span>
                                <SlidersHorizontal className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <select
                                    className="h-10 w-full appearance-none rounded-full border-[#f0eff6] bg-[#f8f8fd] pr-8 pl-9 text-sm sm:w-[150px]"
                                    value={roleFilter}
                                    onChange={(event) =>
                                        onRoleFilter(
                                            event.target
                                                .value as UserRoleFilter,
                                        )
                                    }
                                >
                                    <option>Semua peran</option>
                                    {roleOptions.map((role) => (
                                        <option key={role}>{role}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="relative">
                                <span className="sr-only">Filter status</span>
                                <Filter className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <select
                                    className="h-10 w-full appearance-none rounded-full border-[#f0eff6] bg-[#f8f8fd] pr-8 pl-9 text-sm sm:w-[150px]"
                                    value={statusFilter}
                                    onChange={(event) =>
                                        onStatusFilter(
                                            event.target
                                                .value as UserStatusFilter,
                                        )
                                    }
                                >
                                    <option>Semua status</option>
                                    <option>Aktif</option>
                                    <option>Menunggu</option>
                                </select>
                            </label>
                        </div>
                    </div>
                </div>
                {users.length === 0 ? (
                    <EmptyState
                        title="Pengguna tidak ditemukan"
                        description="Coba ubah kata kunci atau filter yang dipilih."
                        onReset={() => {
                            onSearch('');
                            onRoleFilter('Semua peran');
                            onStatusFilter('Semua status');
                        }}
                    />
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[730px] text-left text-sm">
                                <thead className="bg-muted/40 text-xs font-medium text-muted-foreground">
                                    <tr>
                                        <th className="px-5 py-3.5">
                                            NAMA PENGGUNA
                                        </th>
                                        <th className="px-4 py-3.5">PERAN</th>
                                        <th className="px-4 py-3.5">STATUS</th>
                                        <th className="px-4 py-3.5">
                                            INFORMASI
                                        </th>
                                        <th className="px-4 py-3.5 text-right">
                                            AKSI
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {users.map((user) => (
                                        <tr
                                            key={user.id}
                                            className="transition hover:bg-muted/20"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <Avatar name={user.name} />
                                                    <div className="min-w-0">
                                                        <p className="font-medium">
                                                            {user.name}
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {user.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <RoleBadge role={user.role} />
                                            </td>
                                            <td className="px-4 py-4">
                                                <StatusBadge
                                                    status={user.status}
                                                />
                                            </td>
                                            <td className="max-w-[210px] truncate px-4 py-4 text-muted-foreground">
                                                {user.detail}
                                            </td>
                                            <td className="px-4 py-4">
                                                <UserActions
                                                    user={user}
                                                    onDetails={onDetails}
                                                    onEdit={onEdit}
                                                    onDelete={onDelete}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="divide-y md:hidden">
                            {users.map((user) => (
                                <article className="p-4" key={user.id}>
                                    <div className="flex items-start gap-3">
                                        <Avatar name={user.name} />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold">
                                                {user.name}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                {user.email}
                                            </p>
                                        </div>
                                        <UserActions
                                            user={user}
                                            onDetails={onDetails}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                            compact
                                        />
                                    </div>
                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                        <RoleBadge role={user.role} />
                                        <StatusBadge status={user.status} />
                                        <span className="text-xs text-muted-foreground">
                                            {user.detail}
                                        </span>
                                    </div>
                                </article>
                            ))}
                        </div>
                        <div className="flex items-center justify-between border-t px-4 py-3.5 sm:px-5">
                            <p className="text-xs text-muted-foreground">
                                Menampilkan {users.length} dari {totalUsers}{' '}
                                pengguna
                            </p>
                            <div className="flex gap-1">
                                <button
                                    className="rounded-lg border p-2 text-muted-foreground disabled:opacity-40"
                                    disabled
                                    aria-label="Halaman sebelumnya"
                                >
                                    <ChevronLeft className="size-4" />
                                </button>
                                <button
                                    className="rounded-lg border bg-muted px-3 py-1.5 text-xs font-semibold"
                                    aria-current="page"
                                >
                                    1
                                </button>
                                <button
                                    className="rounded-lg border p-2 text-muted-foreground disabled:opacity-40"
                                    disabled
                                    aria-label="Halaman berikutnya"
                                >
                                    <ChevronRight className="size-4" />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

function ClassesContent({
    classes,
    totalClasses,
    search,
    statusFilter,
    onSearch,
    onStatusFilter,
    onCreate,
    onDetails,
    onEdit,
    onDelete,
}: {
    classes: DemoClass[];
    totalClasses: number;
    search: string;
    statusFilter: DemoClassStatusFilter;
    onSearch: (value: string) => void;
    onStatusFilter: (value: DemoClassStatusFilter) => void;
    onCreate: () => void;
    onDetails: (demoClass: DemoClass) => void;
    onEdit: (demoClass: DemoClass) => void;
    onDelete: (demoClass: DemoClass) => void;
}) {
    return (
        <>
            <PageHeading
                title="Data Kelas"
                description="Atur kelas, wali kelas, jumlah siswa, dan jadwal."
                actionLabel="Tambah kelas"
                actionIcon={Plus}
                onAction={onCreate}
            />
            <div className="mt-6 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="font-semibold">Daftar kelas</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Tahun ajaran 2026/2027 · {classes.length} kelas
                            ditemukan
                        </p>
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:max-w-[500px] sm:flex-row">
                        <div className="relative min-w-0 flex-1">
                            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(event) =>
                                    onSearch(event.target.value)
                                }
                                className="h-10 rounded-full border-[#f0eff6] bg-[#f8f8fd] pl-9"
                                placeholder="Cari kelas atau wali kelas..."
                                aria-label="Cari kelas"
                            />
                        </div>
                        <label className="relative">
                            <span className="sr-only">Filter status kelas</span>
                            <select
                                className="h-10 w-full appearance-none rounded-full border-[#f0eff6] bg-[#f8f8fd] px-4 pr-9 text-sm sm:w-[150px]"
                                value={statusFilter}
                                onChange={(event) =>
                                    onStatusFilter(
                                        event.target
                                            .value as DemoClassStatusFilter,
                                    )
                                }
                            >
                                <option>Semua status</option>
                                <option>Aktif</option>
                                <option>Nonaktif</option>
                            </select>
                        </label>
                    </div>
                </div>
                {classes.length === 0 ? (
                    <EmptyState
                        title="Kelas tidak ditemukan"
                        description="Coba kata kunci yang berbeda."
                        onReset={() => onSearch('')}
                    />
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[700px] text-left text-sm">
                                <thead className="border-y bg-[#f8f8fd] text-xs text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3.5">KELAS</th>
                                        <th className="px-4 py-3.5">
                                            WALI KELAS
                                        </th>
                                        <th className="px-4 py-3.5">
                                            JUMLAH SISWA
                                        </th>
                                        <th className="px-4 py-3.5">STATUS</th>
                                        <th className="px-4 py-3.5 text-right">
                                            AKSI
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {classes.map((demoClass) => (
                                        <tr
                                            className="hover:bg-muted/20"
                                            key={demoClass.id}
                                        >
                                            <td className="px-4 py-4">
                                                <div className="flex items-center gap-3">
                                                    <span className="flex size-9 items-center justify-center rounded-xl bg-muted">
                                                        <BookOpen className="size-4" />
                                                    </span>
                                                    <div>
                                                        <p className="font-medium">
                                                            {demoClass.name}
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {demoClass.id}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                {demoClass.homeroomTeacher}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <UsersRound className="size-3.5 text-muted-foreground" />
                                                    {demoClass.studentCount}{' '}
                                                    siswa
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <ClassStatusBadge
                                                    status={demoClass.status}
                                                />
                                            </td>
                                            <td className="px-4 py-4">
                                                <ClassActions
                                                    demoClass={demoClass}
                                                    onDetails={onDetails}
                                                    onEdit={onEdit}
                                                    onDelete={onDelete}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="grid gap-3 md:hidden">
                            {classes.map((demoClass) => (
                                <article
                                    className="rounded-xl border p-4"
                                    key={demoClass.id}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <span className="flex size-10 items-center justify-center rounded-xl bg-muted">
                                                <BookOpen className="size-4" />
                                            </span>
                                            <div>
                                                <h3 className="font-semibold">
                                                    {demoClass.name}
                                                </h3>
                                                <p className="text-xs text-muted-foreground">
                                                    {demoClass.level} ·{' '}
                                                    {demoClass.id}
                                                </p>
                                                <div className="mt-1">
                                                    <ClassStatusBadge
                                                        status={
                                                            demoClass.status
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <ClassActions
                                            demoClass={demoClass}
                                            onDetails={onDetails}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                            compact
                                        />
                                    </div>
                                    <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                                        <div>
                                            <p className="text-muted-foreground">
                                                Wali kelas
                                            </p>
                                            <p className="mt-1 font-medium">
                                                {demoClass.homeroomTeacher}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-muted-foreground">
                                                Jumlah siswa
                                            </p>
                                            <p className="mt-1 font-medium">
                                                {demoClass.studentCount} siswa
                                            </p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="text-muted-foreground">
                                                Jadwal
                                            </p>
                                            <p className="mt-1 font-medium">
                                                {demoClass.schedule}
                                            </p>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t pt-4">
                            <p className="text-xs text-muted-foreground">
                                Menampilkan {classes.length} dari {totalClasses}{' '}
                                kelas
                            </p>
                            <div className="flex gap-1">
                                <button
                                    className="rounded-lg border p-2 text-muted-foreground disabled:opacity-40"
                                    disabled
                                    aria-label="Halaman sebelumnya"
                                >
                                    <ChevronLeft className="size-4" />
                                </button>
                                <button
                                    className="rounded-lg border bg-muted px-3 py-1.5 text-xs font-semibold"
                                    aria-current="page"
                                >
                                    1
                                </button>
                                <button
                                    className="rounded-lg border p-2 text-muted-foreground disabled:opacity-40"
                                    disabled
                                    aria-label="Halaman berikutnya"
                                >
                                    <ChevronRight className="size-4" />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

function PageHeading({
    title,
    description,
    actionLabel,
    actionIcon: Icon,
    onAction,
}: {
    title: string;
    description: string;
    actionLabel: string;
    actionIcon: typeof Plus;
    onAction: () => void;
}) {
    return (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">
                    {title}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {description}
                </p>
            </div>
            <Button
                onClick={onAction}
                className="h-11 w-full gap-2 rounded-full px-6 sm:w-auto"
            >
                <Icon className="size-4" />
                {actionLabel}
            </Button>
        </div>
    );
}

function Avatar({ name }: { name: string }) {
    return (
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
            {initials(name)}
        </div>
    );
}

function RoleBadge({ role }: { role: DemoUserRole }) {
    const classes: Record<DemoUserRole, string> = {
        Admin: 'border-primary/20 bg-primary/5 text-primary',
        Guru: 'border-sky-500/20 bg-sky-500/5 text-sky-700 dark:text-sky-300',
        Siswa: 'border-violet-500/20 bg-violet-500/5 text-violet-700 dark:text-violet-300',
        'Orang Tua':
            'border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300',
    };
    return (
        <span
            className={cn(
                'inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium',
                classes[role],
            )}
        >
            {role}
        </span>
    );
}

function StatusBadge({ status }: { status: DemoUserStatus }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
                status === 'Aktif'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    status === 'Aktif' ? 'bg-emerald-500' : 'bg-amber-500',
                )}
            />
            {status}
        </span>
    );
}

function ClassStatusBadge({ status }: { status: DemoClass['status'] }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
                status === 'Aktif'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    status === 'Aktif' ? 'bg-emerald-500' : 'bg-rose-500',
                )}
            />
            {status}
        </span>
    );
}

function UserActions({
    user,
    onDetails,
    onEdit,
    onDelete,
    compact = false,
}: {
    user: DemoUser;
    onDetails: (user: DemoUser) => void;
    onEdit: (user: DemoUser) => void;
    onDelete: (user: DemoUser) => void;
    compact?: boolean;
}) {
    return (
        <div
            className={cn('flex items-center gap-1', !compact && 'justify-end')}
        >
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Lihat ${user.name}`}
                onClick={() => onDetails(user)}
            >
                <Eye className="size-4" />
            </button>
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Edit ${user.name}`}
                onClick={() => onEdit(user)}
            >
                <Settings className="size-4" />
            </button>
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Hapus ${user.name}`}
                onClick={() => onDelete(user)}
            >
                <X className="size-4" />
            </button>
        </div>
    );
}

function ClassActions({
    demoClass,
    onDetails,
    onEdit,
    onDelete,
    compact = false,
}: {
    demoClass: DemoClass;
    onDetails: (demoClass: DemoClass) => void;
    onEdit: (demoClass: DemoClass) => void;
    onDelete: (demoClass: DemoClass) => void;
    compact?: boolean;
}) {
    return (
        <div
            className={cn('flex items-center gap-1', !compact && 'justify-end')}
        >
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Lihat ${demoClass.name}`}
                onClick={() => onDetails(demoClass)}
            >
                <Eye className="size-4" />
            </button>
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Edit ${demoClass.name}`}
                onClick={() => onEdit(demoClass)}
            >
                <Settings className="size-4" />
            </button>
            <button
                className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Hapus ${demoClass.name}`}
                onClick={() => onDelete(demoClass)}
            >
                <X className="size-4" />
            </button>
        </div>
    );
}

function EmptyState({
    title,
    description,
    onReset,
}: {
    title: string;
    description: string;
    onReset: () => void;
}) {
    return (
        <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
                <Search className="size-5 text-muted-foreground" />
            </span>
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {description}
            </p>
            <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={onReset}
            >
                Atur ulang pencarian
            </Button>
        </div>
    );
}

function UserFormDialog({
    open,
    user,
    defaultRole,
    onOpenChange,
    onSave,
}: {
    open: boolean;
    user: DemoUser | null;
    defaultRole: DemoUserRole;
    onOpenChange: (open: boolean) => void;
    onSave: (input: DemoUserInput) => void;
}) {
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => setErrors({}), [open, user]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const name = formValue(formData, 'name').trim();
        const email = formValue(formData, 'email').trim();
        const role = formValue(formData, 'role', 'Siswa') as DemoUserRole;
        const status = formValue(formData, 'status', 'Aktif') as DemoUserStatus;
        const detail = formValue(formData, 'detail').trim();
        const nextErrors: Record<string, string> = {};

        if (name.length < 2)
            nextErrors.name = 'Nama minimal terdiri dari 2 karakter.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            nextErrors.email = 'Masukkan alamat email yang valid.';
        if (!detail) nextErrors.detail = 'Informasi tambahan perlu diisi.';
        setErrors(nextErrors);

        if (Object.keys(nextErrors).length === 0) {
            onSave({ name, email, role, status, detail });
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
                <DialogHeader>
                    <DialogTitle>
                        {user ? 'Edit pengguna' : 'Tambah pengguna'}
                    </DialogTitle>
                    <DialogDescription>
                        Perubahan hanya berlaku di sesi demo ini dan belum
                        dikirim ke server.
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit} noValidate>
                    <Field label="Nama lengkap" name="name" error={errors.name}>
                        <Input
                            id="name"
                            name="name"
                            defaultValue={user?.name}
                            placeholder="Contoh: Siti Rahmawati"
                            autoFocus
                        />
                    </Field>
                    <Field
                        label="Alamat email"
                        name="email"
                        error={errors.email}
                    >
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            defaultValue={user?.email}
                            placeholder="nama@sekolah.id"
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Peran" name="role">
                            <select
                                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                                id="role"
                                name="role"
                                defaultValue={user?.role ?? defaultRole}
                            >
                                {roleOptions.map((role) => (
                                    <option key={role}>{role}</option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Status" name="status">
                            <select
                                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                                id="status"
                                name="status"
                                defaultValue={user?.status ?? 'Aktif'}
                            >
                                <option>Aktif</option>
                                <option>Menunggu</option>
                            </select>
                        </Field>
                    </div>
                    <Field
                        label="Informasi tambahan"
                        name="detail"
                        error={errors.detail}
                    >
                        <Input
                            id="detail"
                            name="detail"
                            defaultValue={user?.detail}
                            placeholder="Kelas, mata pelajaran, atau relasi siswa"
                        />
                    </Field>
                    <DialogFooter className="mt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Batal
                        </Button>
                        <Button type="submit">
                            {user ? 'Simpan perubahan' : 'Tambah pengguna'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ClassFormDialog({
    open,
    demoClass,
    teachers,
    onOpenChange,
    onSave,
}: {
    open: boolean;
    demoClass: DemoClass | null;
    teachers: DemoUser[];
    onOpenChange: (open: boolean) => void;
    onSave: (input: DemoClassInput) => void;
}) {
    const [errors, setErrors] = useState<Record<string, string>>({});
    useEffect(() => setErrors({}), [open, demoClass]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const name = formValue(formData, 'name').trim();
        const level = formValue(formData, 'level', 'Kelas 7');
        const homeroomTeacher = formValue(formData, 'homeroomTeacher').trim();
        const studentCount = Number(formData.get('studentCount'));
        const schedule = formValue(formData, 'schedule').trim();
        const status = formValue(
            formData,
            'status',
            'Aktif',
        ) as DemoClass['status'];
        const nextErrors: Record<string, string> = {};
        if (name.length < 2) nextErrors.name = 'Nama kelas perlu diisi.';
        if (!homeroomTeacher) nextErrors.homeroomTeacher = 'Pilih wali kelas.';
        if (
            !Number.isInteger(studentCount) ||
            studentCount < 1 ||
            studentCount > 50
        )
            nextErrors.studentCount = 'Jumlah siswa harus antara 1 dan 50.';
        if (!schedule) nextErrors.schedule = 'Jadwal kelas perlu diisi.';
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length === 0)
            onSave({
                name,
                level,
                homeroomTeacher,
                studentCount,
                schedule,
                status,
            });
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
                <DialogHeader>
                    <DialogTitle>
                        {demoClass ? 'Edit kelas' : 'Tambah kelas'}
                    </DialogTitle>
                    <DialogDescription>
                        Lengkapi informasi dasar kelas untuk prototipe sekolah.
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit} noValidate>
                    <Field
                        label="Nama kelas"
                        name="name"
                        id="class-name"
                        error={errors.name}
                    >
                        <Input
                            id="class-name"
                            name="name"
                            defaultValue={demoClass?.name}
                            placeholder="Contoh: Kelas 7C"
                            autoFocus
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Tingkat" name="level">
                            <select
                                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                                id="level"
                                name="level"
                                defaultValue={demoClass?.level ?? 'Kelas 7'}
                            >
                                <option>Kelas 7</option>
                                <option>Kelas 8</option>
                                <option>Kelas 9</option>
                            </select>
                        </Field>
                        <Field
                            label="Jumlah siswa"
                            name="studentCount"
                            error={errors.studentCount}
                        >
                            <Input
                                id="studentCount"
                                name="studentCount"
                                type="number"
                                min="1"
                                max="50"
                                defaultValue={demoClass?.studentCount ?? 28}
                            />
                        </Field>
                    </div>
                    <Field
                        label="Wali kelas"
                        name="homeroomTeacher"
                        error={errors.homeroomTeacher}
                    >
                        <select
                            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                            id="homeroomTeacher"
                            name="homeroomTeacher"
                            defaultValue={demoClass?.homeroomTeacher ?? ''}
                        >
                            <option value="">Pilih guru</option>
                            {teachers.map((teacher) => (
                                <option key={teacher.id}>{teacher.name}</option>
                            ))}
                        </select>
                    </Field>
                    <Field
                        label="Jadwal kelas"
                        name="schedule"
                        error={errors.schedule}
                    >
                        <Input
                            id="schedule"
                            name="schedule"
                            defaultValue={
                                demoClass?.schedule ?? 'Senin–Jumat · 07.00'
                            }
                            placeholder="Senin–Jumat · 07.00"
                        />
                    </Field>
                    <Field label="Status" name="class-status">
                        <select
                            className="h-10 w-full rounded-full border-[#f0eff6] bg-[#f8f8fd] px-4 text-sm"
                            id="class-status"
                            name="status"
                            defaultValue={demoClass?.status ?? 'Aktif'}
                        >
                            <option>Aktif</option>
                            <option>Nonaktif</option>
                        </select>
                    </Field>
                    <DialogFooter className="mt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Batal
                        </Button>
                        <Button type="submit">
                            {demoClass ? 'Simpan perubahan' : 'Tambah kelas'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function Field({
    label,
    name,
    id = name,
    error,
    children,
}: {
    label: string;
    name: string;
    id?: string;
    error?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {error && (
                <p className="text-xs text-destructive" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

function UserDetailsDialog({
    user,
    onOpenChange,
}: {
    user: DemoUser | null;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={user !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[440px]">
                {user && (
                    <>
                        <DialogHeader>
                            <DialogTitle>Detail pengguna</DialogTitle>
                            <DialogDescription>
                                Informasi akun dalam data demo.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex items-center gap-4 rounded-xl bg-muted/60 p-4">
                            <Avatar name={user.name} />
                            <div>
                                <p className="font-semibold">{user.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    {user.email}
                                </p>
                            </div>
                        </div>
                        <dl className="grid gap-3 text-sm">
                            <DetailRow label="ID pengguna" value={user.id} />
                            <DetailRow label="Peran" value={user.role} />
                            <DetailRow label="Status" value={user.status} />
                            <DetailRow label="Informasi" value={user.detail} />
                        </dl>
                        <DialogFooter>
                            <Button onClick={() => onOpenChange(false)}>
                                Tutup
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

function ClassDetailsDialog({
    demoClass,
    onOpenChange,
}: {
    demoClass: DemoClass | null;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={demoClass !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[440px]">
                {demoClass && (
                    <>
                        <DialogHeader>
                            <DialogTitle>Detail kelas</DialogTitle>
                            <DialogDescription>
                                Informasi kelas pada tahun ajaran 2026/2027.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex items-center gap-4 rounded-xl bg-muted/60 p-4">
                            <span className="flex size-12 items-center justify-center rounded-xl bg-card">
                                <BookOpen className="size-5" />
                            </span>
                            <div>
                                <p className="font-semibold">
                                    {demoClass.name}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {demoClass.id}
                                </p>
                            </div>
                        </div>
                        <dl className="grid gap-3 text-sm">
                            <DetailRow
                                label="Tingkat"
                                value={demoClass.level}
                            />
                            <DetailRow
                                label="Wali kelas"
                                value={demoClass.homeroomTeacher}
                            />
                            <DetailRow
                                label="Jumlah siswa"
                                value={`${demoClass.studentCount} siswa`}
                            />
                            <DetailRow
                                label="Status"
                                value={demoClass.status}
                            />
                            <DetailRow
                                label="Jadwal"
                                value={demoClass.schedule}
                            />
                        </dl>
                        <DialogFooter>
                            <Button onClick={() => onOpenChange(false)}>
                                Tutup
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-4 border-b pb-3 last:border-b-0 last:pb-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
        </div>
    );
}

function AuthScreen({
    screen,
    onNavigate,
}: {
    screen: 'login' | 'register';
    onNavigate: (screen: Screen) => void;
}) {
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const isRegister = screen === 'register';

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isRegister) {
            const formData = new FormData(event.currentTarget);
            const password = formValue(formData, 'password');
            const passwordConfirmation = formValue(
                formData,
                'password_confirmation',
            );

            if (password !== passwordConfirmation) {
                setSuccessMessage('');
                setErrorMessage('Konfirmasi kata sandi belum sama.');

                return;
            }

            setErrorMessage('');
            setSuccessMessage(
                'Permintaan aktivasi demo berhasil disiapkan. Akun belum dibuat dan data belum dikirim.',
            );
            return;
        }
        onNavigate('dashboard');
        toast.success('Anda masuk ke tampilan demo admin.');
    }

    return (
        <main
            className="flex min-h-screen bg-white text-[#1b1b23]"
            style={
                {
                    '--primary': '#0084ff',
                    '--primary-foreground': '#ffffff',
                    '--background': '#ffffff',
                    '--foreground': '#1b1b23',
                    '--card': '#ffffff',
                    '--card-foreground': '#1b1b23',
                    '--muted': '#f8f8fd',
                    '--muted-foreground': '#5e5d67',
                    '--border': '#f0eff6',
                    '--input': '#e3e1ec',
                    fontFamily:
                        '"Plus Jakarta Sans", "Instrument Sans", sans-serif',
                } as React.CSSProperties
            }
        >
            <section className="relative hidden w-1/3 flex-col justify-between bg-[#e8f7ff] px-10 py-8 lg:flex xl:w-[42%] xl:px-[38px]">
                <div className="flex items-center justify-between">
                    <button
                        className="rounded-full p-2 text-[#0084ff] transition hover:bg-white/70"
                        aria-label="Kembali ke demo"
                        onClick={() => onNavigate('dashboard')}
                    >
                        <ArrowLeft className="size-5" />
                    </button>
                    <div className="flex items-center gap-2 text-[#0084ff]">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-[#0084ff] text-white">
                            <ClipboardCheck className="size-4" />
                        </span>
                        <span className="font-semibold">HADIR</span>
                    </div>
                </div>
                <div className="mx-auto w-full max-w-[400px]">
                    <div className="overflow-hidden rounded-[24px] border border-white/70 bg-white/70 shadow-sm">
                        <img
                            src="/images/hadir-login-illustration.png"
                            alt="Ilustrasi siswa menggunakan portal presensi HADIR"
                            className="block h-auto w-full"
                            width="400"
                            height="299"
                        />
                    </div>
                    <p className="mx-auto mt-4 max-w-[350px] text-center text-xs leading-5 text-[#5e5d67]">
                        Akses portal absensi dan pemantauan kedisiplinan siswa
                        secara aman dari browser desktop.
                    </p>
                </div>
                <p className="text-xs text-[#5e5d67]">
                    Butuh bantuan akun? Hubungi Tata Usaha Sekolah.
                </p>
            </section>

            <section className="flex min-h-screen flex-1 flex-col items-center justify-center px-5 py-8 sm:px-10">
                <div className="mb-8 flex w-full max-w-[360px] items-center justify-between lg:hidden">
                    <Brand onClick={() => onNavigate('login')} />
                    <span className="rounded-full bg-[#e8f7ff] px-3 py-1 text-[10px] font-semibold text-[#0084ff]">
                        MODE DEMO
                    </span>
                </div>
                <div className="w-full max-w-[360px] rounded-[24px] border border-[#f0eff6] bg-white px-6 py-7 shadow-[0_10px_30px_rgba(27,27,35,0.08)] sm:px-8 sm:py-8">
                    <div className="mb-6 text-center">
                        <h1 className="text-[22px] leading-7 font-bold tracking-tight">
                            {isRegister ? 'Buat akun' : 'Selamat Datang'}
                        </h1>
                        <p className="mt-1.5 text-xs leading-5 text-[#5e5d67]">
                            {isRegister
                                ? 'Daftar untuk mengakses portal sekolah.'
                                : 'Masuk dengan NIS siswa atau ID akun orang tua Anda'}
                        </p>
                    </div>
                    {successMessage && (
                        <div
                            className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-800"
                            role="status"
                        >
                            {successMessage}
                        </div>
                    )}
                    {errorMessage && (
                        <div
                            className="mb-4 rounded-xl border border-rose-500/20 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-800"
                            role="alert"
                        >
                            {errorMessage}
                        </div>
                    )}
                    <form className="grid gap-4" onSubmit={submit}>
                        {isRegister && (
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="activation-name"
                                    className="text-xs"
                                >
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="activation-name"
                                    name="name"
                                    placeholder="Nama sesuai identitas"
                                    minLength={2}
                                    required
                                    className="h-12 rounded-full bg-[#f8f8fd] px-4 text-sm"
                                />
                            </div>
                        )}
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor={
                                    isRegister ? 'activation-email' : 'auth-id'
                                }
                                className="text-xs"
                            >
                                {isRegister ? 'Email' : 'NIS / ID Orang Tua'}
                            </Label>
                            <Input
                                id={isRegister ? 'activation-email' : 'auth-id'}
                                name={isRegister ? 'email' : 'userId'}
                                type={isRegister ? 'email' : 'text'}
                                autoComplete={isRegister ? 'email' : 'username'}
                                placeholder={
                                    isRegister
                                        ? 'nama@email.com'
                                        : 'Masukkan NIS atau ID akun'
                                }
                                required
                                className="h-12 rounded-full bg-[#f8f8fd] px-4 text-sm"
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <div className="flex items-center justify-between">
                                <Label
                                    htmlFor={
                                        isRegister
                                            ? 'activation-password'
                                            : 'auth-password'
                                    }
                                    className="text-xs"
                                >
                                    Kata sandi
                                </Label>
                                {!isRegister && (
                                    <button
                                        type="button"
                                        className="text-xs font-medium text-[#0084ff] hover:underline"
                                        onClick={() =>
                                            toast.info(
                                                'Tautan reset kata sandi belum tersedia di demo.',
                                            )
                                        }
                                    >
                                        Lupa Password?
                                    </button>
                                )}
                            </div>
                            <div className="relative">
                                <Input
                                    id={
                                        isRegister
                                            ? 'activation-password'
                                            : 'auth-password'
                                    }
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete={
                                        isRegister
                                            ? 'new-password'
                                            : 'current-password'
                                    }
                                    placeholder="Masukkan kata sandi"
                                    required
                                    minLength={8}
                                    className="h-12 rounded-full bg-[#f8f8fd] px-4 pr-12 text-sm"
                                />
                                <button
                                    type="button"
                                    className="absolute inset-y-0 right-2 flex w-9 items-center justify-center rounded-full text-[#5e5d67] hover:bg-black/5"
                                    aria-label={
                                        showPassword
                                            ? 'Sembunyikan kata sandi'
                                            : 'Tampilkan kata sandi'
                                    }
                                    onClick={() =>
                                        setShowPassword((visible) => !visible)
                                    }
                                >
                                    {showPassword ? (
                                        <EyeOff className="size-4" />
                                    ) : (
                                        <Eye className="size-4" />
                                    )}
                                </button>
                            </div>
                        </div>
                        {isRegister && (
                            <>
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="activation-password-confirmation"
                                        className="text-xs"
                                    >
                                        Konfirmasi kata sandi
                                    </Label>
                                    <Input
                                        id="activation-password-confirmation"
                                        name="password_confirmation"
                                        type="password"
                                        autoComplete="new-password"
                                        placeholder="Ulangi kata sandi"
                                        minLength={8}
                                        required
                                        className="h-12 rounded-full bg-[#f8f8fd] px-4 text-sm"
                                    />
                                </div>
                                <p className="rounded-2xl bg-[#e8f7ff] px-3 py-2.5 text-xs leading-5 text-[#5e5d67]">
                                    Akun admin tidak tersedia melalui
                                    pendaftaran publik.
                                </p>
                            </>
                        )}
                        <Button
                            type="submit"
                            className="mt-1 h-12 w-full rounded-full text-sm"
                        >
                            {isRegister ? 'Daftar' : 'Masuk'}
                        </Button>
                    </form>
                    <button
                        className="mt-5 w-full text-center text-xs font-semibold text-[#0084ff] hover:underline"
                        onClick={() =>
                            onNavigate(isRegister ? 'login' : 'register')
                        }
                    >
                        {isRegister
                            ? 'Sudah punya akun? Masuk'
                            : 'Belum punya akun? Aktivasi akun'}
                    </button>
                    <p className="mt-5 text-center text-[11px] leading-5 text-[#5e5d67]">
                        Prototipe frontend. Form ini tidak mengirim kredensial
                        atau membuat akun.
                    </p>
                </div>
            </section>
        </main>
    );
}

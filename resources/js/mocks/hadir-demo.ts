export type DemoUserRole = 'Admin' | 'Guru' | 'Siswa' | 'Orang Tua';
export type DemoUserStatus = 'Aktif' | 'Menunggu';

export type DemoUser = {
    id: string;
    name: string;
    email: string;
    role: DemoUserRole;
    status: DemoUserStatus;
    detail: string;
};

export type DemoClass = {
    id: string;
    name: string;
    level: string;
    homeroomTeacher: string;
    studentCount: number;
    schedule: string;
    status: 'Aktif' | 'Nonaktif';
};

export const initialDemoUsers: DemoUser[] = [
    {
        id: 'USR-001',
        name: 'Alya Putri',
        email: 'alya.putri@sekolah.id',
        role: 'Admin',
        status: 'Aktif',
        detail: 'Administrasi sekolah',
    },
    {
        id: 'USR-002',
        name: 'Bima Pratama',
        email: 'bima.pratama@sekolah.id',
        role: 'Guru',
        status: 'Aktif',
        detail: 'Wali kelas 8A',
    },
    {
        id: 'USR-003',
        name: 'Citra Maharani',
        email: 'citra.maharani@sekolah.id',
        role: 'Guru',
        status: 'Aktif',
        detail: 'Guru Matematika',
    },
    {
        id: 'USR-004',
        name: 'Daffa Ramadhan',
        email: 'daffa.ramadhan@sekolah.id',
        role: 'Siswa',
        status: 'Aktif',
        detail: 'Kelas 8A · 2408012',
    },
    {
        id: 'USR-005',
        name: 'Nadia Kusuma',
        email: 'nadia.kusuma@sekolah.id',
        role: 'Siswa',
        status: 'Menunggu',
        detail: 'Kelas 7B · 2407021',
    },
    {
        id: 'USR-006',
        name: 'Rina Wulandari',
        email: 'rina.wulandari@email.id',
        role: 'Orang Tua',
        status: 'Aktif',
        detail: 'Orang tua Daffa Ramadhan',
    },
    {
        id: 'USR-007',
        name: 'Fajar Nugroho',
        email: 'fajar.nugroho@sekolah.id',
        role: 'Guru',
        status: 'Menunggu',
        detail: 'Guru IPA',
    },
];

export const initialDemoClasses: DemoClass[] = [
    {
        id: 'CLS-001',
        name: 'Kelas 7A',
        level: 'Kelas 7',
        homeroomTeacher: 'Dewi Anggraini',
        studentCount: 28,
        schedule: 'Senin–Jumat · 07.00',
        status: 'Aktif',
    },
    {
        id: 'CLS-002',
        name: 'Kelas 7B',
        level: 'Kelas 7',
        homeroomTeacher: 'Fajar Nugroho',
        studentCount: 27,
        schedule: 'Senin–Jumat · 07.00',
        status: 'Aktif',
    },
    {
        id: 'CLS-003',
        name: 'Kelas 8A',
        level: 'Kelas 8',
        homeroomTeacher: 'Bima Pratama',
        studentCount: 30,
        schedule: 'Senin–Jumat · 07.00',
        status: 'Aktif',
    },
    {
        id: 'CLS-004',
        name: 'Kelas 8B',
        level: 'Kelas 8',
        homeroomTeacher: 'Citra Maharani',
        studentCount: 29,
        schedule: 'Senin–Jumat · 07.00',
        status: 'Aktif',
    },
    {
        id: 'CLS-005',
        name: 'Kelas 9A',
        level: 'Kelas 9',
        homeroomTeacher: 'Hendra Saputra',
        studentCount: 26,
        schedule: 'Senin–Jumat · 07.00',
        status: 'Aktif',
    },
];

export const demoAttendance = [
    { label: 'Hadir', value: 864, percentage: 88, color: 'bg-primary' },
    { label: 'Izin', value: 54, percentage: 6, color: 'bg-amber-400' },
    { label: 'Alpa', value: 62, percentage: 6, color: 'bg-rose-400' },
];

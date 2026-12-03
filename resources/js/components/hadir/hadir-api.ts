export type SchoolRole = 'admin' | 'teacher' | 'student' | 'parent';
export type AttendanceStatus = 'hadir' | 'izin' | 'alpa';
export type SessionType = 'arrival' | 'departure';
export type AiProviderKey = 'groq' | 'gemini';

export type TeamInfo = { id: number; name: string; slug: string };

export type Member = {
    id: number;
    name: string;
    email: string;
    school_role: SchoolRole;
    school_role_label: string;
    is_active: boolean;
};

export type SchoolClass = {
    id: number;
    name: string;
    grade: string;
    schedule: string | null;
    is_active: boolean;
    students_count: number;
    teachers: { id: number; name: string }[];
    homeroom_teacher: { id: number; name: string } | null;
};

export type Student = {
    id: number;
    student_number: string;
    name: string;
    gender?: 'L' | 'P' | null;
    school_class_id: number | null;
    user_id: number | null;
    is_active: boolean;
    school_class: { id: number; name: string } | null;
};

export type Semester = {
    id: number;
    academic_year_id: number;
    name: string;
    number: number;
    starts_on: string;
    ends_on: string;
    is_active: boolean;
    academic_year?: { id: number; name: string; is_active: boolean };
};

export type AcademicYear = {
    id: number;
    name: string;
    starts_on: string;
    ends_on: string;
    is_active: boolean;
    semesters?: Semester[];
};

export type Subject = {
    id: number;
    code: string;
    name: string;
    description: string | null;
    is_active: boolean;
};

export type Schedule = {
    id: number;
    academic_year_id: number;
    semester_id: number;
    school_class_id: number;
    subject_id: number;
    teacher_id: number;
    day_of_week: number;
    start_time: string;
    end_time: string;
    room: string | null;
    is_active: boolean;
    academic_year?: { id: number; name: string; is_active: boolean };
    semester?: { id: number; name: string; number: number; is_active: boolean };
    school_class?: { id: number; name: string; grade: string };
    subject?: { id: number; code: string; name: string };
    teacher?: { id: number; name: string; email: string };
};

export type AttendanceSession = {
    id: number;
    school_class_id: number;
    starts_at: string;
    ends_at: string;
    status: 'open' | 'closed';
    session_type?: SessionType;
    school_class: { id: number; name: string };
    subject?: { id: number; code: string; name: string } | null;
    hadir_count: number;
    izin_count: number;
    alpa_count: number;
};

export type AttendanceRecordEdit = {
    id: number;
    before_status: string;
    after_status: string;
    reason: string;
    changed_by_name: string | null;
    created_at: string | null;
};

export type AttendanceRosterRow = {
    student: { id: number; student_number: string; name: string };
    record: {
        id: number;
        status: AttendanceStatus;
        late_minutes: number;
        checked_in_at: string | null;
        source: string;
        correction_reason: string | null;
        edits: AttendanceRecordEdit[];
    } | null;
};

export type AttendanceAppeal = {
    id: number;
    attendance_record_id: number;
    student_id: number;
    requested_status: 'hadir' | 'izin';
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    review_note: string | null;
    reviewed_at: string | null;
    created_at: string;
    student?: {
        id: number;
        student_number: string;
        name: string;
        school_class?: { id: number; name: string } | null;
    };
    attendance_record?: {
        id: number;
        status: AttendanceStatus;
        late_minutes: number;
        attendance_session?: {
            id: number;
            starts_at: string;
            session_type: SessionType;
            subject?: { id: number; code: string; name: string } | null;
        } | null;
    };
    submitter?: { id: number; name: string } | null;
    reviewer?: { id: number; name: string } | null;
};

export type ParentStudentLink = {
    id: number;
    student_id: number;
    relationship: 'ayah' | 'ibu' | 'wali';
    is_primary: boolean;
    is_active: boolean;
    student: {
        id: number;
        student_number: string;
        name: string;
        class_name: string | null;
    } | null;
};

export type ParentRecord = {
    id: number;
    name: string;
    email: string;
    is_active: boolean;
    links: ParentStudentLink[];
};

export type HadirNotificationItem = {
    id: number;
    type: string;
    title: string;
    body: string;
    url: string | null;
    read_at: string | null;
    created_at: string;
};

export type StudentReportRow = {
    student_id: number;
    student_number: string;
    name: string;
    class_name: string;
    hadir: number;
    izin: number;
    alpa: number;
    terlambat: number;
    catatan: number;
    persentase_hadir: number;
    predikat: string;
};

export type Report = {
    periode: { mulai: string; sampai: string };
    jumlah_sesi: number;
    total: {
        hadir: number;
        izin: number;
        alpa: number;
        terlambat: number;
        catatan: number;
        persentase_hadir: number;
    };
    per_kelas: {
        label: string;
        hadir: number;
        izin: number;
        alpa: number;
        terlambat?: number;
    }[];
    per_siswa?: StudentReportRow[];
};

export type AiConfig = {
    defaultProvider: AiProviderKey;
    providers: Record<
        AiProviderKey,
        {
            configured: boolean;
            model: string;
        }
    >;
};

export const dayNames: Record<number, string> = {
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
    7: 'Minggu',
};

export function csrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? ''
    );
}

export async function apiRequest<T>(
    path: string,
    method = 'GET',
    body?: unknown,
): Promise<T> {
    const response = await fetch(path, {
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
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        const firstError = payload.errors
            ? Object.values(payload.errors)[0]?.[0]
            : undefined;
        throw new Error(
            firstError ?? payload.message ?? 'Permintaan belum berhasil.',
        );
    }

    return payload as T;
}

export function formText(formData: FormData, key: string): string {
    const value = formData.get(key);

    return typeof value === 'string' ? value : '';
}

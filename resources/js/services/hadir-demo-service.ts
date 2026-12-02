import type {
    DemoClass,
    DemoUser,
    DemoUserRole,
    DemoUserStatus,
} from '@/mocks/hadir-demo';

export type DemoUserInput = Omit<DemoUser, 'id'>;
export type DemoClassInput = Omit<DemoClass, 'id'>;
export type DemoClassStatusFilter = DemoClass['status'] | 'Semua status';

export function filterDemoUsers(
    users: DemoUser[],
    search: string,
    role: DemoUserRole | 'Semua peran',
    status: DemoUserStatus | 'Semua status',
): DemoUser[] {
    const normalizedSearch = search.trim().toLocaleLowerCase('id');

    return users.filter((user) => {
        const matchesSearch =
            normalizedSearch.length === 0 ||
            [user.name, user.email, user.id, user.detail].some((value) =>
                value.toLocaleLowerCase('id').includes(normalizedSearch),
            );
        const matchesRole = role === 'Semua peran' || user.role === role;
        const matchesStatus =
            status === 'Semua status' || user.status === status;

        return matchesSearch && matchesRole && matchesStatus;
    });
}

export function filterDemoClasses(
    classes: DemoClass[],
    search: string,
    status: DemoClassStatusFilter,
): DemoClass[] {
    const normalizedSearch = search.trim().toLocaleLowerCase('id');

    return classes.filter((demoClass) => {
        const matchesSearch = [
            demoClass.name,
            demoClass.level,
            demoClass.homeroomTeacher,
        ].some((value) =>
            value.toLocaleLowerCase('id').includes(normalizedSearch),
        );
        const matchesStatus =
            status === 'Semua status' || demoClass.status === status;

        return matchesSearch && matchesStatus;
    });
}

export function createDemoUser(input: DemoUserInput): DemoUser {
    return { ...input, id: `USR-${Date.now().toString().slice(-6)}` };
}

export function createDemoClass(input: DemoClassInput): DemoClass {
    return { ...input, id: `CLS-${Date.now().toString().slice(-6)}` };
}

export function updateDemoUser(
    users: DemoUser[],
    userId: string,
    input: DemoUserInput,
): DemoUser[] {
    return users.map((user) =>
        user.id === userId ? { ...user, ...input } : user,
    );
}

export function removeDemoUser(users: DemoUser[], userId: string): DemoUser[] {
    return users.filter((user) => user.id !== userId);
}

export function updateDemoClass(
    classes: DemoClass[],
    classId: string,
    input: DemoClassInput,
): DemoClass[] {
    return classes.map((demoClass) =>
        demoClass.id === classId ? { ...demoClass, ...input } : demoClass,
    );
}

export function removeDemoClass(
    classes: DemoClass[],
    classId: string,
): DemoClass[] {
    return classes.filter((demoClass) => demoClass.id !== classId);
}

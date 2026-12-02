<?php

namespace App\Enums;

enum SchoolRole: string
{
    case Admin = 'admin';
    case Teacher = 'teacher';
    case Student = 'student';
    case Parent = 'parent';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin',
            self::Teacher => 'Guru',
            self::Student => 'Siswa',
            self::Parent => 'Orang tua',
        };
    }
}

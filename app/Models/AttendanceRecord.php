<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['attendance_session_id', 'student_id', 'status', 'checked_in_at', 'late_minutes', 'source', 'recorded_by', 'correction_reason'])]
class AttendanceRecord extends Model
{
    protected function casts(): array
    {
        return [
            'checked_in_at' => 'immutable_datetime',
            'late_minutes' => 'integer',
        ];
    }

    public function attendanceSession(): BelongsTo
    {
        return $this->belongsTo(AttendanceSession::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function edits(): HasMany
    {
        return $this->hasMany(AttendanceRecordEdit::class);
    }

    public function appeals(): HasMany
    {
        return $this->hasMany(AttendanceAppeal::class);
    }
}

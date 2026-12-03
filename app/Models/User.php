<?php

namespace App\Models;

use App\Concerns\HasTeams;
use App\Enums\SchoolRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property int|null $current_team_id
 * @property bool $must_change_password
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Team|null $currentTeam
 * @property-read Collection<int, Team> $ownedTeams
 * @property-read Student|null $student
 * @property-read Collection<int, Membership> $teamMemberships
 * @property-read Collection<int, Team> $teams
 */
#[Fillable(['name', 'email', 'password', 'current_team_id'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasTeams, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'must_change_password' => 'boolean',
        ];
    }

    public function schoolRole(?Team $team = null): ?SchoolRole
    {
        $teamId = $team?->id ?? $this->current_team_id;

        if ($teamId === null) {
            return null;
        }

        return $this->teamMemberships()
            ->where('team_id', $teamId)
            ->where('is_active', true)
            ->first()
            ?->school_role;
    }

    public function resolveSchoolRole(?Team $team = null): ?SchoolRole
    {
        if ($team !== null) {
            $role = $this->schoolRole($team);

            if ($role !== null) {
                return $role;
            }

            return $this->student()
                ->where('team_id', $team->id)
                ->where('is_active', true)
                ->exists()
                ? SchoolRole::Student
                : null;
        }

        $role = $this->schoolRole();

        if ($role !== null) {
            return $role;
        }

        if ($this->student()->where('is_active', true)->exists()) {
            return SchoolRole::Student;
        }

        return $this->teamMemberships()
            ->whereNotNull('school_role')
            ->where('is_active', true)
            ->first()
            ?->school_role;
    }

    public function resolveSchoolTeam(): ?Team
    {
        if ($this->current_team_id !== null) {
            $current = $this->currentTeam()->first();
            if ($current !== null && $this->schoolRole($current) !== null) {
                return $current;
            }
        }

        $membership = $this->teamMemberships()
            ->with('team')
            ->whereNotNull('school_role')
            ->where('is_active', true)
            ->first();

        return $membership?->team ?? $this->currentTeam()->first() ?? $this->personalTeam() ?? $this->teams()->first();
    }

    public function student(): HasOne
    {
        return $this->hasOne(Student::class);
    }

    public function parentStudentLinks(): HasMany
    {
        return $this->hasMany(ParentStudent::class, 'parent_user_id');
    }

    public function children(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'parent_students', 'parent_user_id', 'student_id')
            ->withPivot(['id', 'team_id', 'relationship', 'is_primary', 'is_active'])
            ->withTimestamps();
    }

    public function hadirNotifications(): HasMany
    {
        return $this->hasMany(HadirNotification::class);
    }
}

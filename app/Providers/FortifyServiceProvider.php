<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Enums\SchoolRole;
use App\Http\Responses\LoginResponse;
use App\Http\Responses\RegisterResponse;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(LoginResponseContract::class, LoginResponse::class);
        $this->app->singleton(RegisterResponseContract::class, RegisterResponse::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
        Fortify::authenticateUsing(function (Request $request): ?User {
            $identifier = trim((string) $request->input(Fortify::username(), ''));
            $password = (string) $request->input('password', '');
            $audience = trim((string) $request->input('audience', 'general'));

            if ($audience === '') {
                $audience = 'general';
            }

            if (! in_array($audience, ['student', 'parent', 'teacher', 'general'], true)) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Konteks portal login tidak valid.',
                ]);
            }

            if ($identifier === '') {
                return null;
            }

            $user = User::query()->where('email', mb_strtolower($identifier))->first();

            if (! $user && in_array($audience, ['student', 'general'], true)) {
                $matchingStudents = User::query()
                    ->whereHas('student', fn ($query) => $query
                        ->where('student_number', $identifier)
                        ->where('is_active', true))
                    ->limit(2)
                    ->get();

                if ($matchingStudents->count() !== 1) {
                    return null;
                }

                $user = $matchingStudents->first();
            }

            if (! $user || ($user->student && ! $user->student->is_active)) {
                return null;
            }

            if (! Hash::check($password, $user->password)) {
                return null;
            }

            $role = $user->resolveSchoolRole();

            if ($role === null && $user->teamMemberships()->whereNotNull('school_role')->where('is_active', false)->exists()) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Akun Anda sedang dinonaktifkan oleh Admin sekolah.',
                ]);
            }

            if ($audience === 'student' && $role !== SchoolRole::Student) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Akun ini tidak terdaftar sebagai Murid. Gunakan portal login yang sesuai.',
                ]);
            }

            if ($audience === 'parent' && $role !== SchoolRole::Parent) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Akun ini tidak terdaftar sebagai Orang Tua/Wali. Gunakan portal login yang sesuai.',
                ]);
            }

            if ($audience === 'teacher' && ! in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true)) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Akun ini tidak memiliki akses portal Guru/Admin. Gunakan portal login yang sesuai.',
                ]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'status' => $request->session()->get('status'),
            'teamInvitation' => $this->teamInvitation($request),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn (Request $request) => Inertia::render('auth/register', [
            'teamInvitation' => $this->teamInvitation($request),
        ]));

    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

    }

    /**
     * Get the pending team invitation context for auth pages.
     *
     * @return array{code: string, teamName: string}|null
     */
    private function teamInvitation(Request $request): ?array
    {
        $invitationCode = $request->query('invitation');

        if (! is_string($invitationCode)) {
            return null;
        }

        $invitation = TeamInvitation::query()
            ->with('team')
            ->where('code', $invitationCode)
            ->whereNull('accepted_at')
            ->where(fn ($query) => $query
                ->whereNull('expires_at')
                ->orWhere('expires_at', '>=', now()))
            ->first();

        if (! $invitation) {
            return null;
        }

        return [
            'code' => $invitation->code,
            'teamName' => $invitation->team->name,
        ];
    }
}

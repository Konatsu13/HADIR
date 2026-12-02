<?php

namespace App\Http\Controllers\Hadir;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StudentHomeController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        abort_unless($user instanceof User, 403);

        $student = $user->student()->with('schoolClass:id,name')->firstOrFail();

        abort_unless($student->is_active, 403);

        return Inertia::render('hadir/student-home', [
            'student' => [
                'name' => $student->name,
                'studentNumber' => $student->student_number,
                'className' => $student->schoolClass?->name,
            ],
            'status' => $request->session()->get('status'),
        ]);
    }
}

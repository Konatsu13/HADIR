<?php

namespace App\Services\Hadir;

use App\Enums\SchoolRole;
use App\Models\AiQueryLog;
use App\Models\SchoolClass;
use App\Models\Team;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class NlpQueryService
{
    private const int MAX_LIMIT = 50;

    /**
     * Allowlisted resources, logical field mappings, and supported operators.
     *
     * @return array<string, array{fields: array<string, string>, numeric_fields: list<string>}>
     */
    private function schemaCatalog(): array
    {
        return [
            'students' => [
                'fields' => [
                    'student_id' => 'students.id',
                    'student_number' => 'students.student_number',
                    'student_name' => 'students.name',
                    'gender' => 'students.gender',
                    'is_active' => 'students.is_active',
                    'class_id' => 'students.school_class_id',
                    'class_name' => 'school_classes.name',
                    'grade' => 'school_classes.grade',
                ],
                'numeric_fields' => ['student_id', 'class_id'],
            ],
            'school_classes' => [
                'fields' => [
                    'class_id' => 'school_classes.id',
                    'class_name' => 'school_classes.name',
                    'grade' => 'school_classes.grade',
                    'is_active' => 'school_classes.is_active',
                    'homeroom_teacher_name' => 'homeroom.name',
                ],
                'numeric_fields' => ['class_id'],
            ],
            'attendance_records' => [
                'fields' => [
                    'record_id' => 'attendance_records.id',
                    'status' => 'attendance_records.status',
                    'late_minutes' => 'attendance_records.late_minutes',
                    'checked_in_at' => 'attendance_records.checked_in_at',
                    'source' => 'attendance_records.source',
                    'session_type' => 'attendance_sessions.session_type',
                    'session_starts_at' => 'attendance_sessions.starts_at',
                    'student_id' => 'students.id',
                    'student_number' => 'students.student_number',
                    'student_name' => 'students.name',
                    'class_id' => 'school_classes.id',
                    'class_name' => 'school_classes.name',
                    'subject_name' => 'subjects.name',
                    'academic_year_name' => 'academic_years.name',
                    'semester_name' => 'semesters.name',
                ],
                'numeric_fields' => ['record_id', 'late_minutes', 'student_id', 'class_id'],
            ],
            'attendance_sessions' => [
                'fields' => [
                    'session_id' => 'attendance_sessions.id',
                    'session_type' => 'attendance_sessions.session_type',
                    'session_status' => 'attendance_sessions.status',
                    'starts_at' => 'attendance_sessions.starts_at',
                    'ends_at' => 'attendance_sessions.ends_at',
                    'class_id' => 'school_classes.id',
                    'class_name' => 'school_classes.name',
                    'subject_name' => 'subjects.name',
                    'academic_year_name' => 'academic_years.name',
                    'semester_name' => 'semesters.name',
                ],
                'numeric_fields' => ['session_id', 'class_id'],
            ],
            'schedules' => [
                'fields' => [
                    'schedule_id' => 'schedules.id',
                    'day_of_week' => 'schedules.day_of_week',
                    'start_time' => 'schedules.start_time',
                    'end_time' => 'schedules.end_time',
                    'room' => 'schedules.room',
                    'class_name' => 'school_classes.name',
                    'subject_code' => 'subjects.code',
                    'subject_name' => 'subjects.name',
                    'teacher_name' => 'teachers.name',
                    'academic_year_name' => 'academic_years.name',
                    'semester_name' => 'semesters.name',
                ],
                'numeric_fields' => ['schedule_id', 'day_of_week'],
            ],
            'subjects' => [
                'fields' => [
                    'subject_id' => 'subjects.id',
                    'code' => 'subjects.code',
                    'name' => 'subjects.name',
                    'is_active' => 'subjects.is_active',
                ],
                'numeric_fields' => ['subject_id'],
            ],
            'teachers' => [
                'fields' => [
                    'teacher_id' => 'users.id',
                    'teacher_name' => 'users.name',
                    'teacher_email' => 'users.email',
                ],
                'numeric_fields' => ['teacher_id'],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function ask(Team $team, User $user, string $question, ?string $provider = null): array
    {
        $role = $user->schoolRole($team);
        if (! in_array($role, [SchoolRole::Admin, SchoolRole::Teacher], true)) {
            throw new RuntimeException('Hanya Admin atau Guru yang dapat menggunakan AI Assistant.');
        }

        $selectedProvider = strtolower(trim((string) ($provider ?: config('hadir.ai.provider', 'gemini'))));
        if (! in_array($selectedProvider, ['groq', 'gemini'], true)) {
            throw new InvalidArgumentException('Provider AI harus groq atau gemini.');
        }

        $model = $selectedProvider === 'groq'
            ? (string) config('services.groq.model')
            : (string) config('services.gemini.model');

        $startedAt = hrtime(true);
        $plan = null;
        $compiledSql = null;

        try {
            $plan = $this->generateQueryPlan($selectedProvider, $question);
            $validatedPlan = $this->validatePlan($plan);
            $execution = $this->executePlan($team, $user, $role, $validatedPlan);
            $compiledSql = $execution['sql'];
            $rows = $execution['rows'];
            $answer = $this->synthesizeAnswer($selectedProvider, $question, $rows, $validatedPlan);

            $durationMs = (int) ((hrtime(true) - $startedAt) / 1_000_000);

            AiQueryLog::query()->create([
                'team_id' => $team->id,
                'user_id' => $user->id,
                'provider' => $selectedProvider,
                'model' => $model,
                'question' => $question,
                'query_plan' => $validatedPlan,
                'compiled_sql' => $compiledSql,
                'row_count' => count($rows),
                'status' => 'success',
                'duration_ms' => $durationMs,
            ]);

            return [
                'provider' => $selectedProvider === 'groq' ? 'Groq' : 'Gemini',
                'provider_key' => $selectedProvider,
                'model' => $model,
                'question' => $question,
                'answer' => $answer,
                'sql' => $compiledSql,
                'query_plan' => $validatedPlan,
                'rows' => $rows,
                'row_count' => count($rows),
            ];
        } catch (Throwable $exception) {
            $durationMs = (int) ((hrtime(true) - $startedAt) / 1_000_000);

            AiQueryLog::query()->create([
                'team_id' => $team->id,
                'user_id' => $user->id,
                'provider' => $selectedProvider,
                'model' => $model,
                'question' => $question,
                'query_plan' => is_array($plan) ? $plan : null,
                'compiled_sql' => $compiledSql,
                'row_count' => 0,
                'status' => $exception instanceof InvalidArgumentException ? 'rejected' : 'error',
                'error_message' => mb_substr($exception->getMessage(), 0, 500),
                'duration_ms' => $durationMs,
            ]);

            throw $exception;
        }
    }

    /**
     * Validate a structured query plan strictly against the allowlist.
     *
     * @param  array<string, mixed>  $plan
     * @return array<string, mixed>
     */
    public function validatePlan(array $plan): array
    {
        if (isset($plan['sql']) || isset($plan['raw_sql']) || isset($plan['query'])) {
            throw new InvalidArgumentException('Rencana query mentah tidak diizinkan.');
        }

        $catalog = $this->schemaCatalog();
        $resource = $plan['resource'] ?? null;

        if (! is_string($resource) || ! isset($catalog[$resource])) {
            throw new InvalidArgumentException('Resource data tidak valid atau tidak diizinkan.');
        }

        $allowedFields = $catalog[$resource]['fields'];
        $numericFields = $catalog[$resource]['numeric_fields'];

        $select = [];
        foreach (($plan['select'] ?? []) as $field) {
            if (! is_string($field) || ! isset($allowedFields[$field])) {
                throw new InvalidArgumentException("Kolom select '{$field}' tidak diizinkan.");
            }
            $select[] = $field;
        }

        $aggregations = [];
        $allowedMetrics = ['count', 'sum', 'avg', 'hadir_count', 'izin_count', 'alpa_count', 'late_count', 'attendance_rate'];
        foreach (($plan['aggregations'] ?? []) as $agg) {
            if (! is_array($agg)) {
                throw new InvalidArgumentException('Format agregasi tidak valid.');
            }
            $fn = $agg['fn'] ?? '';
            $field = $agg['field'] ?? ($agg['column'] ?? null);
            $alias = $agg['alias'] ?? $fn;

            if (! is_string($fn) || ! in_array($fn, $allowedMetrics, true)) {
                throw new InvalidArgumentException("Fungsi agregasi '{$fn}' tidak diizinkan.");
            }

            if (in_array($fn, ['hadir_count', 'izin_count', 'alpa_count', 'late_count', 'attendance_rate'], true) && $resource !== 'attendance_records') {
                throw new InvalidArgumentException("Metrik '{$fn}' hanya tersedia pada attendance_records.");
            }

            if (in_array($fn, ['sum', 'avg'], true)) {
                if (! is_string($field) || ! in_array($field, $numericFields, true)) {
                    throw new InvalidArgumentException("Kolom numerik untuk {$fn} tidak valid.");
                }
            } elseif ($fn === 'count' && $field !== null && $field !== '*') {
                if (! is_string($field) || ! isset($allowedFields[$field])) {
                    throw new InvalidArgumentException("Kolom count '{$field}' tidak diizinkan.");
                }
            }

            if (! is_string($alias) || ! preg_match('/^[a-z][a-z0-9_]{0,40}$/', $alias)) {
                $alias = $fn;
            }

            $aggregations[] = [
                'fn' => $fn,
                'field' => $field,
                'alias' => $alias,
            ];
        }

        if ($select === [] && $aggregations === []) {
            $select = array_slice(array_keys($allowedFields), 0, 5);
        }

        $filters = [];
        $allowedOps = ['=', '!=', '>', '>=', '<', '<=', 'like', 'in', 'between'];
        foreach (($plan['filters'] ?? []) as $filter) {
            if (! is_array($filter)) {
                throw new InvalidArgumentException('Format filter tidak valid.');
            }
            $field = $filter['field'] ?? '';
            $op = strtolower((string) ($filter['op'] ?? '='));
            $value = $filter['value'] ?? null;

            if (! is_string($field) || ! isset($allowedFields[$field])) {
                throw new InvalidArgumentException("Kolom filter '{$field}' tidak diizinkan.");
            }
            if (! in_array($op, $allowedOps, true)) {
                throw new InvalidArgumentException("Operator filter '{$op}' tidak diizinkan.");
            }
            if ($op === 'in' && (! is_array($value) || $value === [] || count($value) > 25)) {
                throw new InvalidArgumentException('Nilai operator IN harus berupa array non-kosong.');
            }
            if ($op === 'between' && (! is_array($value) || count($value) !== 2)) {
                throw new InvalidArgumentException('Nilai operator BETWEEN harus berisi tepat 2 nilai.');
            }

            $filters[] = [
                'field' => $field,
                'op' => $op,
                'value' => $value,
            ];
        }

        $groupBy = [];
        foreach (($plan['group_by'] ?? []) as $field) {
            if (! is_string($field) || ! isset($allowedFields[$field])) {
                throw new InvalidArgumentException("Kolom group_by '{$field}' tidak diizinkan.");
            }
            $groupBy[] = $field;
        }

        $aliasNames = array_column($aggregations, 'alias');
        $orderBy = null;
        if (isset($plan['order_by']) && is_array($plan['order_by'])) {
            $orderField = $plan['order_by']['field'] ?? '';
            $direction = strtolower((string) ($plan['order_by']['direction'] ?? 'desc'));
            if (is_string($orderField) && (isset($allowedFields[$orderField]) || in_array($orderField, $aliasNames, true))) {
                $orderBy = [
                    'field' => $orderField,
                    'direction' => $direction === 'asc' ? 'asc' : 'desc',
                ];
            }
        }

        $limit = (int) ($plan['limit'] ?? 20);
        $limit = max(1, min(self::MAX_LIMIT, $limit));

        return [
            'resource' => $resource,
            'select' => $select,
            'aggregations' => $aggregations,
            'filters' => $filters,
            'group_by' => $groupBy,
            'order_by' => $orderBy,
            'limit' => $limit,
        ];
    }

    /**
     * Compile and execute the validated query plan using Laravel Query Builder.
     *
     * @param  array<string, mixed>  $plan
     * @return array{sql: string, rows: list<array<string, mixed>>}
     */
    public function executePlan(Team $team, User $user, SchoolRole $role, array $plan): array
    {
        $catalog = $this->schemaCatalog();
        $resource = $plan['resource'];
        $fieldMap = $catalog[$resource]['fields'];

        $teacherClassIds = $role === SchoolRole::Teacher
            ? SchoolClass::query()
                ->where('team_id', $team->id)
                ->whereHas('teachers', fn ($q) => $q->whereKey($user->id))
                ->pluck('id')
                ->all()
            : null;

        $query = $this->baseQuery($resource, $team, $user, $role, $teacherClassIds);

        $selectParts = [];
        foreach ($plan['select'] as $field) {
            $selectParts[] = $fieldMap[$field].' as '.$field;
        }

        foreach ($plan['aggregations'] as $agg) {
            $alias = $agg['alias'];
            $expr = match ($agg['fn']) {
                'count' => $agg['field'] !== null && $agg['field'] !== '*'
                    ? 'COUNT('.$fieldMap[$agg['field']].') as '.$alias
                    : 'COUNT(*) as '.$alias,
                'sum' => 'COALESCE(SUM('.$fieldMap[$agg['field']].'), 0) as '.$alias,
                'avg' => 'ROUND(COALESCE(AVG('.$fieldMap[$agg['field']].'), 0), 2) as '.$alias,
                'hadir_count' => "SUM(CASE WHEN attendance_records.status = 'hadir' THEN 1 ELSE 0 END) as ".$alias,
                'izin_count' => "SUM(CASE WHEN attendance_records.status = 'izin' THEN 1 ELSE 0 END) as ".$alias,
                'alpa_count' => "SUM(CASE WHEN attendance_records.status = 'alpa' THEN 1 ELSE 0 END) as ".$alias,
                'late_count' => 'SUM(CASE WHEN attendance_records.late_minutes > 0 THEN 1 ELSE 0 END) as '.$alias,
                'attendance_rate' => "ROUND(COALESCE(AVG(CASE WHEN attendance_records.status = 'hadir' THEN 100.0 ELSE 0.0 END), 0), 1) as ".$alias,
            };
            $selectParts[] = DB::raw($expr);
        }

        if ($selectParts !== []) {
            $query->select($selectParts);
        }

        foreach ($plan['filters'] as $filter) {
            $column = $fieldMap[$filter['field']];
            $value = $filter['value'];

            match ($filter['op']) {
                'like' => $query->whereRaw('LOWER('.$column.') LIKE ?', ['%'.mb_strtolower((string) $value).'%']),
                'in' => $query->whereIn($column, $value),
                'between' => $query->whereBetween($column, $value),
                default => $query->where($column, $filter['op'], $value),
            };
        }

        foreach ($plan['group_by'] as $groupField) {
            $query->groupBy($fieldMap[$groupField]);
        }

        if ($plan['order_by'] !== null) {
            $orderField = $plan['order_by']['field'];
            $orderCol = $fieldMap[$orderField] ?? $orderField;
            $query->orderBy($orderCol, $plan['order_by']['direction']);
        }

        $query->limit($plan['limit']);

        $rawSql = $this->formatSqlForDisplay($query);

        $rows = DB::transaction(function () use ($query): array {
            if (DB::connection()->getDriverName() === 'pgsql') {
                DB::statement("SET LOCAL statement_timeout = '3000'");
            }

            return $query->get()->map(fn ($row) => (array) $row)->all();
        });

        return [
            'sql' => $rawSql,
            'rows' => $rows,
        ];
    }

    /**
     * @param  list<int>|null  $teacherClassIds
     */
    private function baseQuery(
        string $resource,
        Team $team,
        User $user,
        SchoolRole $role,
        ?array $teacherClassIds,
    ): Builder {
        $restrictClasses = function (Builder $query, string $column) use ($role, $teacherClassIds): void {
            if ($role === SchoolRole::Teacher) {
                $query->whereIn($column, $teacherClassIds === [] ? [-1] : $teacherClassIds);
            }
        };

        return match ($resource) {
            'students' => DB::table('students')
                ->leftJoin('school_classes', 'students.school_class_id', '=', 'school_classes.id')
                ->where('students.team_id', $team->id)
                ->whereNull('students.deleted_at')
                ->tap(fn (Builder $q) => $restrictClasses($q, 'students.school_class_id')),

            'school_classes' => DB::table('school_classes')
                ->leftJoin('users as homeroom', 'school_classes.homeroom_teacher_id', '=', 'homeroom.id')
                ->where('school_classes.team_id', $team->id)
                ->whereNull('school_classes.deleted_at')
                ->tap(fn (Builder $q) => $restrictClasses($q, 'school_classes.id')),

            'attendance_records' => DB::table('attendance_records')
                ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
                ->join('students', 'attendance_records.student_id', '=', 'students.id')
                ->join('school_classes', 'attendance_sessions.school_class_id', '=', 'school_classes.id')
                ->leftJoin('subjects', 'attendance_sessions.subject_id', '=', 'subjects.id')
                ->leftJoin('academic_years', 'attendance_sessions.academic_year_id', '=', 'academic_years.id')
                ->leftJoin('semesters', 'attendance_sessions.semester_id', '=', 'semesters.id')
                ->where('attendance_sessions.team_id', $team->id)
                ->whereNull('students.deleted_at')
                ->tap(fn (Builder $q) => $restrictClasses($q, 'attendance_sessions.school_class_id')),

            'attendance_sessions' => DB::table('attendance_sessions')
                ->join('school_classes', 'attendance_sessions.school_class_id', '=', 'school_classes.id')
                ->leftJoin('subjects', 'attendance_sessions.subject_id', '=', 'subjects.id')
                ->leftJoin('academic_years', 'attendance_sessions.academic_year_id', '=', 'academic_years.id')
                ->leftJoin('semesters', 'attendance_sessions.semester_id', '=', 'semesters.id')
                ->where('attendance_sessions.team_id', $team->id)
                ->tap(fn (Builder $q) => $restrictClasses($q, 'attendance_sessions.school_class_id')),

            'schedules' => DB::table('schedules')
                ->join('school_classes', 'schedules.school_class_id', '=', 'school_classes.id')
                ->join('subjects', 'schedules.subject_id', '=', 'subjects.id')
                ->join('users as teachers', 'schedules.teacher_id', '=', 'teachers.id')
                ->join('academic_years', 'schedules.academic_year_id', '=', 'academic_years.id')
                ->join('semesters', 'schedules.semester_id', '=', 'semesters.id')
                ->where('schedules.team_id', $team->id)
                ->whereNull('schedules.deleted_at')
                ->when($role === SchoolRole::Teacher, fn (Builder $q) => $q->where('schedules.teacher_id', $user->id)),

            'subjects' => DB::table('subjects')
                ->where('subjects.team_id', $team->id)
                ->whereNull('subjects.deleted_at'),

            'teachers' => DB::table('team_members')
                ->join('users', 'team_members.user_id', '=', 'users.id')
                ->where('team_members.team_id', $team->id)
                ->where('team_members.school_role', SchoolRole::Teacher->value)
                ->where('team_members.is_active', true)
                ->when($role === SchoolRole::Teacher, fn (Builder $q) => $q->where('users.id', $user->id)),

            default => throw new InvalidArgumentException('Resource tidak dikenal.'),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function generateQueryPlan(string $provider, string $question): array
    {
        $today = CarbonImmutable::now(config('app.timezone'))->toDateString();
        $catalog = $this->schemaCatalog();
        $schemaSummary = [];
        foreach ($catalog as $resource => $meta) {
            $schemaSummary[$resource] = array_keys($meta['fields']);
        }

        $systemPrompt = <<<PROMPT
Anda adalah perencana query NL2SQL read-only untuk sistem absensi sekolah HADIR.
Tanggal hari ini (Asia/Jakarta): {$today}.

Tugas: Ubah pertanyaan pengguna menjadi JSON structured query plan SAJA (tanpa markdown, tanpa SQL mentah, tanpa penjelasan).
Resource dan field yang diizinkan:
{$this->encodeJson($schemaSummary)}

Aturan format JSON:
{
  "resource": "salah satu resource di atas",
  "select": ["daftar nama field untuk ditampilkan atau dikelompokkan"],
  "aggregations": [
    { "fn": "count|sum|avg|hadir_count|izin_count|alpa_count|late_count|attendance_rate", "field": "nama field atau *", "alias": "nama_alias_snake_case" }
  ],
  "filters": [
    { "field": "nama field", "op": "=|!=|>|>=|<|<=|like|in|between", "value": "nilai atau [awal, akhir]" }
  ],
  "group_by": ["nama field (harus sama dengan field non-agregasi di select)"],
  "order_by": { "field": "nama field atau alias", "direction": "asc|desc" },
  "limit": 20
}

Catatan penting:
- Status kehadiran bernilai 'hadir', 'izin', atau 'alpa'.
- Untuk pertanyaan "hari ini", filter attendance_records.session_starts_at atau attendance_sessions.starts_at dengan op "between" dan value ["{$today} 00:00:00", "{$today} 23:59:59"].
- Untuk persentase kehadiran per kelas, gunakan resource "attendance_records", select ["class_name"], aggregations [{"fn": "hadir_count", "alias": "total_hadir"}, {"fn": "izin_count", "alias": "total_izin"}, {"fn": "alpa_count", "alias": "total_alpa"}, {"fn": "attendance_rate", "alias": "persentase_hadir"}], group_by ["class_name"].
- Hanya SELECT read-only. Jangan pernah mengeluarkan INSERT/UPDATE/DELETE/SQL mentah.
PROMPT;

        $raw = $this->callProvider($provider, $systemPrompt, $question, true);
        $decoded = $this->decodeJsonObject($raw);

        if ($decoded === null) {
            throw new InvalidArgumentException('AI tidak menghasilkan query plan JSON yang valid.');
        }

        return $decoded;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, mixed>  $plan
     */
    private function synthesizeAnswer(string $provider, string $question, array $rows, array $plan): string
    {
        if ($rows === []) {
            $systemPrompt = 'Anda adalah asisten sekolah HADIR. Jawab dalam Bahasa Indonesia singkat dan jujur bahwa tidak ada data yang cocok pada database untuk pertanyaan pengguna. Jangan mengarang angka atau nama.';
        } else {
            $systemPrompt = 'Anda adalah asisten sekolah HADIR. Jawab pertanyaan pengguna dalam Bahasa Indonesia yang jelas dan rapi HANYA berdasarkan hasil query database aktual yang diberikan. Jangan pernah mengarang data tambahan.';
        }

        $userMessage = "Pertanyaan: {$question}\n\nRencana Query: ".$this->encodeJson($plan)."\n\nHasil Database Aktual (".count($rows).' baris): '.$this->encodeJson($rows);

        return $this->callProvider($provider, $systemPrompt, $userMessage, false);
    }

    private function callProvider(string $provider, string $systemPrompt, string $userPrompt, bool $expectJson): string
    {
        if ($provider === 'groq') {
            $apiKey = config('services.groq.api_key');
            if (! is_string($apiKey) || $apiKey === '') {
                throw new RuntimeException('GROQ_API_KEY belum dikonfigurasi pada server.');
            }

            $payload = [
                'model' => config('services.groq.model'),
                'messages' => [
                    ['role' => 'system', 'content' => $systemPrompt],
                    ['role' => 'user', 'content' => $userPrompt],
                ],
                'temperature' => 0.1,
                'max_tokens' => 900,
            ];

            if ($expectJson) {
                $payload['response_format'] = ['type' => 'json_object'];
            }

            $response = Http::connectTimeout(5)
                ->timeout(25)
                ->withToken($apiKey)
                ->post('https://api.groq.com/openai/v1/chat/completions', $payload)
                ->throw();

            $text = $response->json('choices.0.message.content');
            if (! is_string($text) || trim($text) === '') {
                throw new RuntimeException('Groq tidak mengembalikan respons.');
            }

            return trim($text);
        }

        $apiKey = config('services.gemini.api_key');
        if (! is_string($apiKey) || $apiKey === '') {
            throw new RuntimeException('GEMINI_API_KEY belum dikonfigurasi pada server.');
        }

        $model = rawurlencode((string) config('services.gemini.model'));
        $generationConfig = [
            'temperature' => 0.1,
            'maxOutputTokens' => 900,
        ];
        if ($expectJson) {
            $generationConfig['responseMimeType'] = 'application/json';
        }

        $response = Http::connectTimeout(5)
            ->timeout(25)
            ->withHeader('X-Goog-Api-Key', $apiKey)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                'systemInstruction' => [
                    'parts' => [['text' => $systemPrompt]],
                ],
                'contents' => [[
                    'parts' => [['text' => $userPrompt]],
                ]],
                'generationConfig' => $generationConfig,
            ])
            ->throw();

        $text = $response->json('candidates.0.content.parts.0.text');
        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException('Gemini tidak mengembalikan respons.');
        }

        return trim($text);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decodeJsonObject(string $raw): ?array
    {
        $clean = trim($raw);
        if (str_starts_with($clean, '```')) {
            $clean = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $clean) ?? $clean;
        }

        $decoded = json_decode(trim($clean), true);

        return is_array($decoded) ? $decoded : null;
    }

    private function formatSqlForDisplay(Builder $query): string
    {
        $sql = $query->toSql();
        foreach ($query->getBindings() as $binding) {
            $formatted = match (true) {
                is_int($binding), is_float($binding) => (string) $binding,
                is_bool($binding) => $binding ? 'true' : 'false',
                $binding === null => 'NULL',
                default => "'".str_replace("'", "''", (string) $binding)."'",
            };
            $pos = strpos($sql, '?');
            if ($pos !== false) {
                $sql = substr_replace($sql, $formatted, $pos, 1);
            }
        }

        return $sql;
    }

    private function encodeJson(mixed $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }
}

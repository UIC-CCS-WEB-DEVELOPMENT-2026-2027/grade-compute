<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rule\DeleteRuleRequest;
use App\Http\Requests\Rule\StoreRuleRequest;
use App\Http\Requests\Rule\UpdateRuleRequest;
use App\Http\Resources\RuleResource;
use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\RuleCopies;
use App\Support\RuleMath;
use App\Support\RuleSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Grade computation rules (spec/api.md §5.5, F10), for students and professors.
 * A rule belongs to its creator; templates and the rules of the user's classes are
 * read and duplicated, not changed.
 */
class RuleController extends Controller
{
    public const CHANGED = 'This was changed since you opened it.';

    /**
     * GET /api/rules: the rules the user can use, each with its usage.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $rules = ComputationRule::query()
            ->usableBy($request->user())
            ->with(self::usageFor($request->user()))
            ->orderBy('id')
            ->get();

        return RuleResource::collection($rules);
    }

    /**
     * GET /api/rules/{rule}: a rule the user can see; any other is a 404.
     */
    public function show(Request $request, ComputationRule $rule): RuleResource
    {
        Gate::authorize('view', $rule);

        return new RuleResource($rule->load(self::usageFor($request->user())));
    }

    /**
     * POST /api/rules: a new rule, owned by the caller.
     */
    public function store(StoreRuleRequest $request): JsonResponse
    {
        $rule = ComputationRule::create([
            ...self::fields($request->validated()),
            'user_id' => $request->user()->id,
        ]);

        return (new RuleResource($rule->load(self::usageFor($request->user()))))
            ->response()->setStatusCode(201);
    }

    /**
     * PUT /api/rules/{rule}: by its owner. If someone changed it since the editor
     * loaded it (`updatedAt`), it answers 409 with the current rule instead.
     */
    public function update(UpdateRuleRequest $request, ComputationRule $rule): JsonResponse
    {
        return DB::transaction(function () use ($request, $rule) {
            self::ensureUnlocked($rule);
            $rule = ComputationRule::whereKey($rule->id)->lockForUpdate()->firstOrFail();
            $rule->load(self::usageFor($request->user()));
            if ($rule->updated_at?->toJSON() !== $request->validated('updatedAt')) {
                return response()->json([
                    'message' => self::CHANGED,
                    'current' => (new RuleResource($rule))->resolve($request),
                ], 409);
            }
            $rule->update(self::fields($request->validated()));

            return (new RuleResource($rule))->response();
        });
    }

    /**
     * POST /api/rules/{rule}/duplicate: a copy owned by the caller, named as
     * getCopyName does (App\Support\RuleCopies).
     */
    public function duplicate(Request $request, ComputationRule $rule): JsonResponse
    {
        Gate::authorize('duplicate', $rule);
        $user = $request->user();
        $copy = RuleCopies::make($user, $rule);

        return (new RuleResource($copy->load(self::usageFor($user))))->response()->setStatusCode(201);
    }

    /**
     * DELETE /api/rules/{rule}: by its owner. Classes that used it move to the
     * replacement, in the same transaction.
     */
    public function destroy(DeleteRuleRequest $request, ComputationRule $rule): Response
    {
        DB::transaction(function () use ($request, $rule) {
            self::ensureUnlocked($rule);
            $replacementId = $request->validated('replacementRuleId');
            if ($replacementId !== null) {
                SchoolClass::where('computation_rule_id', $rule->id)
                    ->update(['computation_rule_id' => $replacementId]);
            }
            $rule->delete();
        });

        return response()->noContent();
    }

    /**
     * A finalized term's grade depends on the class's rule, so the rule can't be
     * edited or deleted. Its classes are held until the change is saved, so none of them
     * can be finalized in between.
     */
    private static function ensureUnlocked(ComputationRule $rule): void
    {
        $classes = SchoolClass::where('computation_rule_id', $rule->id)->lockForUpdate()->get();
        // The terms are read once their classes are held.
        $classes->load('termGrades');
        if ($classes->contains(fn (SchoolClass $class) => $class->finalizedTerms() !== [])) {
            throw ValidationException::withMessages(['rule' => GradeStatus::RULE_LOCKED]);
        }
    }

    /**
     * The `schoolClasses` relation limited to the user's own classes (taught or
     * taken), with their subjects and terms: RuleResource's usage.
     *
     * @return array<int|string, callable|string>
     */
    public static function usageFor(User $user): array
    {
        return [
            'schoolClasses' => fn ($classes) => $classes
                ->where(fn ($mine) => $mine
                    ->where('professor_id', $user->id)
                    ->orWhereHas('enrolments', fn ($enrolments) => $enrolments->where('student_id', $user->id)))
                ->with('subject')
                ->withCount('enrolments')
                ->orderBy('id'),
            'schoolClasses.termGrades',
        ];
    }

    /**
     * The request's fields as columns: only the parts of a rule the app knows, with
     * the multipliers worked out here.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private static function fields(array $data): array
    {
        $criteria = RuleMath::normalize($data['criteria']);

        return [
            'rule_name' => $data['ruleName'],
            'tags' => $data['tags'],
            'schools' => $data['schools'],
            'criteria' => $criteria,
            'effective_multipliers' => RuleMath::effectiveMultipliers($criteria),
            'settings' => RuleSettings::normalize($data['settings'] ?? null),
        ];
    }
}

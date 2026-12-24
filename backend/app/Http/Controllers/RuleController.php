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
     * getCopyName does: "Name (Copy)", then "(Copy 2)" and on.
     */
    public function duplicate(Request $request, ComputationRule $rule): JsonResponse
    {
        Gate::authorize('duplicate', $rule);
        $user = $request->user();

        $copy = ComputationRule::create([
            'user_id' => $user->id,
            'rule_name' => self::copyName($user, $rule->rule_name),
            'tags' => $rule->tags,
            'schools' => $rule->schools,
            'criteria' => $rule->criteria,
            'effective_multipliers' => $rule->effective_multipliers,
            'settings' => $rule->settings,
            'copied_from_rule_id' => $rule->id,
        ]);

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
     * A finalized class's grades depend on its rule, so the rule can't be edited
     * or deleted. Its classes are held until the change is saved, so none of them
     * can be finalized in between.
     */
    private static function ensureUnlocked(ComputationRule $rule): void
    {
        $statuses = SchoolClass::where('computation_rule_id', $rule->id)->lockForUpdate()->pluck('grade_status');
        if ($statuses->contains('finalized')) {
            throw ValidationException::withMessages(['rule' => GradeStatus::RULE_LOCKED]);
        }
    }

    /**
     * The `schoolClasses` relation limited to the user's own classes (taught or
     * taken), with their subjects: RuleResource's usage.
     *
     * @return array<string, callable>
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
        ];
    }

    /**
     * The request's fields as columns.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private static function fields(array $data): array
    {
        return [
            'rule_name' => $data['ruleName'],
            'tags' => $data['tags'],
            'schools' => $data['schools'],
            'criteria' => $data['criteria'],
            'effective_multipliers' => $data['effectiveMultipliers'],
            'settings' => RuleSettings::normalize($data['settings'] ?? null),
        ];
    }

    /**
     * "Name (Copy)", or the first "(Copy n)" the user doesn't already see. The name
     * is shortened if need be, so the copy's fits the column's 100 characters.
     */
    private static function copyName(User $user, string $name): string
    {
        $named = fn (string $suffix) => mb_substr($name, 0, 100 - mb_strlen($suffix)).$suffix;
        $candidate = $named(' (Copy)');
        for ($number = 2; ComputationRule::nameTaken($user, $candidate); $number++) {
            $candidate = $named(" (Copy $number)");
        }

        return $candidate;
    }
}

<?php

namespace App\Http\Requests\ParentLink;

use App\Support\EmailConfirmation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * What a parent can get (spec/roles/parent.md §8, T-JM-196): the student's answer when
 * making a link (POST /api/parent-link-codes) and allowing a request (POST
 * /api/parent-links/{id}/allow), and their later change (PATCH /api/parent-links/{id}).
 * Where the site can't send emails it isn't asked, and counts as no.
 */
class WeeklyEmailChoiceRequest extends FormRequest
{
    public const CHOOSE = 'Choose what this parent can get.';

    /**
     * The link's own student only. Checked before the input, so someone else's link is a
     * 404, never a 422 that would tell them it exists. A new code has no link yet: its
     * controller checks who may make one.
     */
    public function authorize(): bool
    {
        if ($this->route('parentLink') !== null) {
            Gate::authorize('respond', $this->route('parentLink'));
        }

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return EmailConfirmation::isOffered() ? ['weeklyEmail' => ['bail', 'required', 'boolean']] : [];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['weeklyEmail.*' => self::CHOOSE];
    }

    public function wantsEmail(): bool
    {
        return (bool) ($this->validated()['weeklyEmail'] ?? false);
    }
}

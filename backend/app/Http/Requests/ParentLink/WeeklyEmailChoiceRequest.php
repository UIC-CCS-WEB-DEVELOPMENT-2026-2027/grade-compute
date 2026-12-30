<?php

namespace App\Http\Requests\ParentLink;

use App\Support\EmailConfirmation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * What a parent can get (spec/roles/parent.md §8, T-JM-196): the student's answer when
 * making a link (POST /api/parent-link-codes) and allowing a request (POST
 * /api/parent-links/{id}/allow), and their later change (PATCH /api/parent-links/{id}).
 * Where the site can't send emails it isn't asked, and counts as no.
 */
class WeeklyEmailChoiceRequest extends FormRequest
{
    public const CHOOSE = 'Choose what this parent can get.';

    /** Who may: the controllers' policies. */
    public function authorize(): bool
    {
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

<?php

namespace App\Http\Requests\Professor;

use App\Http\Requests\ChecksListsFirst;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;

/**
 * POST /api/classes/{class}/invitations (spec/api.md §5.6): up to 100 emails, by the
 * class's professor only. One that isn't an email address doesn't stop the others:
 * the answer lists it as skipped.
 */
class InviteStudentsRequest extends FormRequest
{
    use ChecksListsFirst;

    /** The most emails in one request. */
    public const MAX_EMAILS = 100;

    public const NONE = 'Enter at least one email.';

    public const TOO_MANY = 'Send 100 emails or fewer at a time.';

    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('class'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'emails' => ['bail', 'required', 'list', 'max:'.self::MAX_EMAILS],
            'emails.*' => ['string'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'emails.required' => self::NONE,
            'emails.list' => self::NONE,
            'emails.max' => self::TOO_MANY,
            'emails.*.string' => self::NONE,
        ];
    }

    /**
     * The emails in lowercase, each once, by whether it is an email address.
     *
     * @return array{0: list<string>, 1: list<string>} valid, then invalid
     */
    public function emails(): array
    {
        $emails = collect($this->validated('emails'))
            ->map(fn (string $email) => mb_strtolower(trim($email)))
            ->unique()->values();
        [$valid, $invalid] = $emails->partition(
            fn (string $email) => Validator::make(['email' => $email], ['email' => ['required', 'email', 'max:255']])->passes(),
        );

        return [$valid->values()->all(), $invalid->values()->all()];
    }
}

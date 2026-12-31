<?php

namespace App\Http\Requests\Concerns;

use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Support\EmailConfirmation;
use Closure;
use Illuminate\Validation\Rule;

/**
 * The questions about consent (F31, T-JM-128), the same when registering and for an
 * account made before: a student says whether they are under 18 and, if so, gives a
 * parent's or guardian's email. Everyone else ticks the Privacy Notice's box.
 */
trait AsksForConsent
{
    /** The message of the Privacy Notice's box, not ticked. */
    public const TICK_THE_BOX = 'Read the Privacy Notice and tick this box to continue.';

    /**
     * @param  mixed  $ownEmail  the account's own email, which can't be the parent's
     * @return array<string, array<int, mixed>>
     */
    protected function consentRules(bool $isStudent, mixed $ownEmail): array
    {
        $isMinor = $isStudent && $this->boolean('isMinor');

        return [
            'isMinor' => [Rule::excludeIf(! $isStudent), 'bail', 'required', 'boolean'],
            'privacyAccepted' => [Rule::excludeIf($isMinor), 'accepted'],
            'parentEmail' => [
                Rule::excludeIf(! $isMinor),
                'bail',
                $this->siteSendsEmails(...),
                ...RegisterRequest::EMAIL_SHAPE,
                Rule::notIn(is_string($ownEmail) ? [$ownEmail] : []),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function consentMessages(): array
    {
        return [
            'isMinor.*' => 'Choose one.',
            'privacyAccepted.*' => self::TICK_THE_BOX,
            'parentEmail.required' => 'Email is required.',
            'parentEmail.not_in' => "Use your parent's or guardian's own email, not yours.",
            'parentEmail.string' => 'Enter a valid email address.',
            'parentEmail.email' => 'Enter a valid email address.',
            'parentEmail.max' => 'Enter a valid email address.',
        ];
    }

    /** The parent's or guardian's email in lowercase, as it is stored and compared. */
    protected function readParentEmail(): void
    {
        if ($this->has('parentEmail')) {
            $this->merge(['parentEmail' => LoginRequest::asStored($this->input('parentEmail'))]);
        }
    }

    private function siteSendsEmails(string $attribute, mixed $value, Closure $fail): void
    {
        if (! EmailConfirmation::isOffered()) {
            $fail("This site can't send emails, so it can't ask your parent or guardian.");
        }
    }
}

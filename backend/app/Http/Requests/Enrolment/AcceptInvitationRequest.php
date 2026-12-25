<?php

namespace App\Http\Requests\Enrolment;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Arr;

/**
 * POST /api/invitations/{invitation}/accept (spec/api.md §5.3): what joining with a
 * code takes, without the code.
 */
class AcceptInvitationRequest extends JoinClassRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return Arr::except(parent::rules(), 'joinCode');
    }
}

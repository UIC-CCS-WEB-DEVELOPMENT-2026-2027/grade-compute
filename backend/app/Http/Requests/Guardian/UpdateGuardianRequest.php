<?php

namespace App\Http\Requests\Guardian;

use Illuminate\Contracts\Validation\ValidationRule;

/**
 * PATCH /api/guardians/{id} (spec/api.md §5.2): any of the fields, with the same
 * checks as adding one. Only the fields sent change.
 */
class UpdateGuardianRequest extends StoreGuardianRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return array_map(fn (array $rules) => ['sometimes', ...$rules], parent::rules());
    }
}

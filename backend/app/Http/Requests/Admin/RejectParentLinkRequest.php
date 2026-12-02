<?php

namespace App\Http\Requests\Admin;

/**
 * POST /api/admin/parent-links/{id}/reject (spec/api.md §5.8): the note the
 * parent sees, required, up to 200 characters, with the same messages as a
 * verification request's. Administrators only (the route's role check).
 */
class RejectParentLinkRequest extends RejectVerificationRequest
{
    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'note.required' => 'Write a note for the parent.',
            'note.max' => 'Keep the note to 200 characters or fewer.',
        ];
    }
}

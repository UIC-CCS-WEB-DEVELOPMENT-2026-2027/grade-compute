<?php

namespace App\Http\Requests\Concerns;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/**
 * For a save that holds its class (GradeStatus::whileOpen): the request was
 * checked before the class was held, so a maximum, a score or a student may
 * have changed since. checkAgain() runs the same checks on the records as they
 * are now, inside the save's transaction.
 */
trait ChecksAgain
{
    /**
     * @throws ValidationException with the same messages, under the same paths
     */
    public function checkAgain(): void
    {
        $validator = Validator::make([], []);
        foreach ($this->after() as $check) {
            $check($validator);
        }
        if ($validator->errors()->isNotEmpty()) {
            throw new ValidationException($validator);
        }
    }
}

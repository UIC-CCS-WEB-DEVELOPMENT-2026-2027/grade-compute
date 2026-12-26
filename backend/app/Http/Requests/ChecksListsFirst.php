<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Factory;
use Illuminate\Contracts\Validation\Validator;

/**
 * For a request that takes lists: checks each list itself, with its longest length,
 * before the rules for its items ("tasks.*.title"). Laravel writes those out for
 * every item before it checks anything, which a very long list would make run out
 * of memory (spec/api.md §1).
 */
trait ChecksListsFirst
{
    /** @var array<string, mixed>|null */
    private ?array $ownRules = null;

    /** The rules are asked for twice, and some of them count records. */
    protected function validationRules()
    {
        return $this->ownRules ??= parent::validationRules();
    }

    protected function createDefaultValidator(Factory $factory): Validator
    {
        $rules = $this->validationRules();
        $lists = array_filter(
            $rules,
            fn (string $field) => array_filter(array_keys($rules), fn (string $other) => str_starts_with($other, "$field.*")) !== [],
            ARRAY_FILTER_USE_KEY,
        );
        $validator = $factory->make($this->validationData(), $lists, $this->messages(), $this->attributes());

        return $validator->fails() ? $validator : parent::createDefaultValidator($factory);
    }
}

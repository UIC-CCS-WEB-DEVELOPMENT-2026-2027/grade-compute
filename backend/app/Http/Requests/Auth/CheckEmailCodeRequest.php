<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * The code from the email (spec/api.md §5.1), for both ways to confirm one. Spaces in
 * it don't matter.
 */
class CheckEmailCodeRequest extends FormRequest
{
    private const MESSAGE = 'Enter the 6 digits from the email.';

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return ['code' => ['bail', 'required', 'string', 'regex:/\A[0-9]{6}\z/']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_fill_keys(['code.required', 'code.string', 'code.regex'], self::MESSAGE);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $this->merge(['code' => preg_replace('/\s+/', '', $this->input('code'))]);
        }
    }
}

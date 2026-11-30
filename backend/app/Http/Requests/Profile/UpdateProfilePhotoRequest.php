<?php

namespace App\Http\Requests\Profile;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * PUT /api/profile/photo (spec/api.md §5.2, F14): a JPEG, PNG or WebP data URL of
 * at most 300 KB, the limit the browser keeps too
 * (frontend/src/features/settings/resizePhoto.js). The image must really decode.
 */
class UpdateProfilePhotoRequest extends FormRequest
{
    /** The longest data URL accepted, in characters (300 KB). */
    public const MAX_LENGTH = 300 * 1024;

    /** The image types a photo may be, as getimagesizefromstring() names them. */
    public const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    public const UNREADABLE = "That image couldn't be read. Try another file.";

    /**
     * Only the signed-in user's own profile is changed (the controller's policy check).
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'photo' => [
                'bail',
                'required',
                'string',
                'max:'.self::MAX_LENGTH,
                function (string $attribute, mixed $value, Closure $fail) {
                    if (! self::isReadableImage($value)) {
                        $fail(self::UNREADABLE);
                    }
                },
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'photo.required' => self::UNREADABLE,
            'photo.string' => self::UNREADABLE,
            'photo.max' => 'This photo is too large.',
        ];
    }

    /** A base64 data URL whose bytes decode as a JPEG, PNG or WebP image of the type it claims. */
    public static function isReadableImage(string $dataUrl): bool
    {
        if (! preg_match('#^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$#', $dataUrl, $parts)) {
            return false;
        }
        $bytes = base64_decode($parts[2], true);
        $info = $bytes === false ? false : @getimagesizefromstring($bytes);

        return $info !== false && $info['mime'] === $parts[1];
    }
}

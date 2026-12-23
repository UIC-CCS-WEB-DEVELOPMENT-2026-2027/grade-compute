<?php

namespace App\Support;

/**
 * A file sent as evidence (spec/features.md F28): a JPG, PNG or PDF of up to
 * 1 MB, checked from its bytes, never only from its name or the type it claims.
 */
class EvidenceFile
{
    public const MESSAGE = 'Use a JPG, PNG or PDF of up to 1 MB.';

    /** The largest file, in bytes. */
    public const MAX_BYTES = 1024 * 1024;

    /** The longest name kept, the width of its column. */
    private const MAX_NAME = 255;

    /**
     * The columns of a `{name, dataUrl}` file, or null when it can't be accepted.
     *
     * @return array{name: string, type: string, size: int, content: string}|null
     */
    public static function read(mixed $file): ?array
    {
        $name = is_array($file) ? ($file['name'] ?? null) : null;
        $dataUrl = is_array($file) ? ($file['dataUrl'] ?? null) : null;
        if (! is_string($name) || $name === '' || ! is_string($dataUrl)) {
            return null;
        }

        [$start, $base64] = [...explode(',', $dataUrl, 2), ''];
        $bytes = base64_decode($base64, true);
        if ($bytes === false || $bytes === '' || strlen($bytes) > self::MAX_BYTES) {
            return null;
        }
        $type = self::typeOf($bytes);
        if ($type === null || $start !== "data:$type;base64") {
            return null;
        }

        return [
            'name' => mb_substr($name, 0, self::MAX_NAME),
            'type' => $type,
            'size' => strlen($bytes),
            'content' => "data:$type;base64,".base64_encode($bytes),
        ];
    }

    /** What the bytes really are: a JPEG, a PNG or a PDF, or null. */
    private static function typeOf(string $bytes): ?string
    {
        if (str_starts_with($bytes, '%PDF-')) {
            return 'application/pdf';
        }
        $mime = @getimagesizefromstring($bytes)['mime'] ?? null;

        return in_array($mime, ['image/jpeg', 'image/png'], true) ? $mime : null;
    }
}

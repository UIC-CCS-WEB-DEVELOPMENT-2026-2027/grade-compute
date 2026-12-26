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

    /** The longest side of a photo, in pixels. */
    public const MAX_SIDE = 4096;

    public const TOO_WIDE = 'Use a photo of up to 4096 pixels on each side.';

    /** What one student's evidence files can take together, in bytes. */
    public const STUDENT_BYTES = 20 * 1024 * 1024;

    public const STUDENT_FULL = 'Your evidence files have reached 20 MB. Send this question without a file.';

    /** The longest name kept, the width of its column. */
    private const MAX_NAME = 255;

    /** The endings a name can have, by the file's real type; the first is added to one without. */
    private const ENDINGS = ['image/jpeg' => ['jpg', 'jpeg'], 'image/png' => ['png'], 'application/pdf' => ['pdf']];

    /**
     * The columns of a `{name, dataUrl}` file, or the message that says why it can't
     * be accepted.
     *
     * @return array{name: string, type: string, size: int, content: string}|string
     */
    public static function read(mixed $file): array|string
    {
        $name = is_array($file) ? ($file['name'] ?? null) : null;
        $dataUrl = is_array($file) ? ($file['dataUrl'] ?? null) : null;
        if (! is_string($name) || $name === '' || ! is_string($dataUrl)) {
            return self::MESSAGE;
        }

        [$start, $base64] = [...explode(',', $dataUrl, 2), ''];
        $bytes = base64_decode($base64, true);
        if ($bytes === false || $bytes === '' || strlen($bytes) > self::MAX_BYTES) {
            return self::MESSAGE;
        }
        [$type, $width, $height] = self::kindOf($bytes);
        if ($type === null || $start !== "data:$type;base64") {
            return self::MESSAGE;
        }
        // A small file can hold a photo that fills the memory of whoever opens it.
        if (max($width, $height) > self::MAX_SIDE) {
            return self::TOO_WIDE;
        }

        return [
            'name' => self::cleanName($name, $type),
            'type' => $type,
            'size' => strlen($bytes),
            'content' => "data:$type;base64,".base64_encode($bytes),
        ];
    }

    /**
     * The name with only letters, digits, spaces and . - _ ( ), and with the ending
     * of the file's real type, so it can't pass for another kind of file.
     */
    private static function cleanName(string $name, string $type): string
    {
        $name = preg_replace('/[^\p{L}\p{M}\p{N} .\-_()]/u', '', $name) ?? '';
        $endings = self::ENDINGS[$type];
        $ending = $endings[0];
        if (preg_match('/^(.*)\.(jpe?g|png|pdf)$/iu', trim($name), $parts) === 1) {
            $name = $parts[1];
            $ending = in_array(strtolower($parts[2]), $endings, true) ? $parts[2] : $ending;
        }
        $name = trim($name, ' .');

        return mb_substr($name === '' ? 'evidence' : $name, 0, self::MAX_NAME - strlen($ending) - 1).".$ending";
    }

    /**
     * What the bytes really are, a JPEG, a PNG or a PDF, with a photo's sides in
     * pixels. The type is null for anything else.
     *
     * @return array{string|null, int, int}
     */
    private static function kindOf(string $bytes): array
    {
        if (str_starts_with($bytes, '%PDF-')) {
            return ['application/pdf', 0, 0];
        }
        $image = @getimagesizefromstring($bytes);

        return $image !== false && in_array($image['mime'], ['image/jpeg', 'image/png'], true)
            ? [$image['mime'], $image[0], $image[1]]
            : [null, 0, 0];
    }
}

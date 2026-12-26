<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Verified professors (SPEC.md §6, T-JM-171): whoever runs the site sets one code in
 * PROFESSOR_CODE and gives it to the school's professors. Students and parents see
 * "Not verified" beside a professor who hasn't typed it.
 */
class ProfessorVerification
{
    /** A shorter code could be guessed, so it counts as none. */
    public const CODE_LENGTH = 12;

    /** Whether the site has a code, so the app offers its field. */
    public static function isOffered(): bool
    {
        return self::code() !== null;
    }

    public static function isRightCode(mixed $typed): bool
    {
        $code = self::code();

        return $code !== null && is_string($typed) && hash_equals(hash('sha256', $code), hash('sha256', trim($typed)));
    }

    /** Verifies a professor who typed the right code. A second time changes nothing. */
    public static function verify(User $professor): void
    {
        self::set($professor, true);
    }

    /** After a new name: students know the professor by it, so it has to be verified too. */
    public static function clear(User $professor): void
    {
        self::set($professor, false);
    }

    private static function set(User $professor, bool $isVerified): void
    {
        DB::transaction(function () use ($professor, $isVerified) {
            $professor->hold();
            $professor->refresh();
            if (($professor->verified_at !== null) === $isVerified) {
                return;
            }
            $professor->forceFill(['verified_at' => $isVerified ? now() : null])->save();
            AuditTrail::app(
                $isVerified ? 'professor.verified' : 'professor.unverified',
                $professor,
                $isVerified
                    ? "{$professor->name} ({$professor->email}) typed the professor code."
                    : "{$professor->name} ({$professor->email}) changed their name, so they are not verified any more.",
            );
        });
    }

    private static function code(): ?string
    {
        $code = trim((string) config('auth.professor_code'));

        return mb_strlen($code) < self::CODE_LENGTH ? null : $code;
    }
}

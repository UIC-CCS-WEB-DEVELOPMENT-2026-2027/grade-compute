<?php

namespace Database\Seeders;

use App\Models\ComputationRule;
use App\Support\RuleSettings;
use Illuminate\Database\Seeder;

/**
 * Template rules for school levels (spec/grading-rules.md §4, T-JM-64), from
 * database/seeders/data/level-templates.json: read-only for everyone, duplicated
 * before use (F10). It only adds a template that isn't there yet, so it can run
 * again on a database that already has data:
 * `php artisan db:seed --class=LevelTemplateSeeder --force`.
 */
class LevelTemplateSeeder extends Seeder
{
    public const FILE = __DIR__.'/data/level-templates.json';

    public function run(): void
    {
        foreach (self::templates() as $template) {
            ComputationRule::firstOrCreate(
                ['user_id' => null, 'rule_name' => $template['ruleName']],
                [
                    'tags' => $template['tags'],
                    'schools' => $template['schools'],
                    'criteria' => $template['criteria'],
                    'effective_multipliers' => $template['effectiveMultipliers'],
                    'settings' => RuleSettings::normalize($template['settings']),
                ],
            );
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function templates(): array
    {
        return json_decode((string) file_get_contents(self::FILE), true, flags: JSON_THROW_ON_ERROR);
    }
}

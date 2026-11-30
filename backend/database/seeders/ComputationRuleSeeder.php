<?php

namespace Database\Seeders;

use App\Models\ComputationRule;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * db.json's rule `CR-1` as a template, which has no owner, and the professor's copy of
 * it, which their class uses. A rule's name is unique among the rules its owner can
 * see, so the copy has a name of its own; students see it on their subject.
 */
class ComputationRuleSeeder extends Seeder
{
    public const TEMPLATE_NAME = 'Standard IT Rule (70/30)';

    public const PROFESSOR_RULE_NAME = "Prof. Santos's IT Rule (70/30)";

    public function run(): void
    {
        $template = ComputationRule::create([
            'user_id' => null,
            'rule_name' => self::TEMPLATE_NAME,
            'tags' => ['Undergraduate'],
            'schools' => ['University of the Immaculate Conception'],
            'criteria' => [
                [
                    'id' => 'classwork',
                    'name' => 'Classwork',
                    'weight' => 0.7,
                    'children' => [
                        ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
                        ['id' => 'TLA', 'name' => 'TLA', 'weight' => 0.3, 'children' => []],
                    ],
                ],
                ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
            ],
            'effective_multipliers' => ['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3],
        ]);

        $copy = $template->replicate();
        $copy->user_id = User::where('email', UserSeeder::PROFESSOR_EMAIL)->firstOrFail()->id;
        $copy->rule_name = self::PROFESSOR_RULE_NAME;
        $copy->copied_from_rule_id = $template->id;
        $copy->save();
    }
}

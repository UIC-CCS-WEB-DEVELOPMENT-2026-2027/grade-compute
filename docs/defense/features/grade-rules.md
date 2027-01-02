# Grading rules (`features/grade-rules/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/grade-rules/`, `frontend/src/pages/student/GradeRules.jsx`, `frontend/src/pages/student/RuleDetailPage.jsx`, `frontend/src/services/rules.js`, `backend/app/Http/Controllers/RuleController.php`, `backend/app/Http/Requests/Rule/`, `backend/app/Policies/ComputationRulePolicy.php`, `backend/app/Support/RuleMath.php`, `backend/app/Support/RuleSettings.php`, `backend/app/Support/RuleCopies.php`, `backend/app/Support/SavedRules.php`, `backend/database/seeders/LevelTemplateSeeder.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer) ·
[1.3 Backend, prelim](../role-guide.md#13-lead-backend-developer) ·
[1.6 Demo script, prelim](../role-guide.md#16-demo-script)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-saving-an-edited-rule) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

The maths of a rule (share units, effective shares) is in [grade-maths.md](grade-maths.md).
This chapter is the editor and the API around it. Making a rule from an Excel file is in
[class-files.md](class-files.md), and changing which rule a subject uses in [subjects.md](subjects.md).

## 1. What it does

- **Grade Rules** lists the rules the user can use: their own, the built-in templates, and the
  rules of their classes, each as a card with a bar, pie or table preview.
- The **rule page** shows one rule; its owner can edit it with the **pill editor** (criteria,
  subcriteria and percentages that always add up to 100%) and the **settings** (conversion,
  rounding, passing grade, …).
- Students and professors share the same pages: `/student/rules` and `/professor/rules`
  ([useRulesPath.js:1-9](../../../frontend/src/features/grade-rules/hooks/useRulesPath.js#L1-L9)). Only a professor can start a rule from a
  file ([GradeRules.jsx:101](../../../frontend/src/pages/student/GradeRules.jsx#L101)).
- Saving a rule that subjects use asks first, and says which tasks would stop counting.
- Deleting a used rule moves its classes to a replacement first.
- A rule that a **finalized** class uses can only be duplicated
  ([RuleDetailPage.jsx:195-197](../../../frontend/src/pages/student/RuleDetailPage.jsx#L195-L197)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [GradeRules.jsx](../../../frontend/src/pages/student/GradeRules.jsx), [RuleDetailPage.jsx](../../../frontend/src/pages/student/RuleDetailPage.jsx) | The list page and the rule page |
| [useRuleEditor.js](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js) | The editor's state, validation, save, save as new, the impact dialog, the 409 |
| [PillEditor.jsx](../../../frontend/src/features/grade-rules/components/PillEditor.jsx), [PillLevel.jsx](../../../frontend/src/features/grade-rules/components/PillLevel.jsx) | The pill editor: one pill per criterion that has subcriteria |
| [RuleSettingsEditor.jsx](../../../frontend/src/features/grade-rules/components/RuleSettingsEditor.jsx) | The rule's settings |
| [RuleCard.jsx](../../../frontend/src/features/grade-rules/components/RuleCard.jsx), [RuleBar.jsx](../../../frontend/src/features/grade-rules/components/RuleBar.jsx), [RulePieChart.jsx](../../../frontend/src/features/grade-rules/components/RulePieChart.jsx), [RuleHierarchyTable.jsx](../../../frontend/src/features/grade-rules/components/RuleHierarchyTable.jsx) | The previews |
| [RuleDialog.jsx](../../../frontend/src/features/grade-rules/components/RuleDialog.jsx), [DeleteRuleDialog.jsx](../../../frontend/src/features/grade-rules/components/DeleteRuleDialog.jsx) | The impact and delete dialogs |
| [RuleFileButton.jsx](../../../frontend/src/features/grade-rules/components/RuleFileButton.jsx), [RuleFileDialog.jsx](../../../frontend/src/features/grade-rules/components/RuleFileDialog.jsx), [lib/](../../../frontend/src/features/grade-rules/lib/) | A rule from a class record file ([class-files.md](class-files.md)) |
| [rules.js](../../../frontend/src/services/rules.js) (services) | `fetchRules`, `createRule`, `updateRule`, `duplicateRule`, `deleteRule` |
| [RuleController.php](../../../backend/app/Http/Controllers/RuleController.php) | List, show, create, update (with 409), duplicate, delete |
| [StoreRuleRequest.php](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php), [UpdateRuleRequest.php](../../../backend/app/Http/Requests/Rule/UpdateRuleRequest.php), [DeleteRuleRequest.php](../../../backend/app/Http/Requests/Rule/DeleteRuleRequest.php) | The checks, including the rule maths and the replacement |
| [ComputationRulePolicy.php](../../../backend/app/Policies/ComputationRulePolicy.php) | Who may see, change, delete or copy a rule |
| [RuleMath.php](../../../backend/app/Support/RuleMath.php), [RuleSettings.php](../../../backend/app/Support/RuleSettings.php) | The rule maths and the settings' checks in PHP |
| [RuleCopies.php](../../../backend/app/Support/RuleCopies.php) | A copy of a rule, and the copies a student needs after leaving a class |
| [SavedRules.php](../../../backend/app/Support/SavedRules.php) | `php artisan rules:check`: does each saved rule still pass today's checks? |
| [LevelTemplateSeeder.php](../../../backend/database/seeders/LevelTemplateSeeder.php) | The templates for school levels |

Tests: [rules.test.js](../../../frontend/src/lib/rules.test.js), [ruleSettings.test.js](../../../frontend/src/lib/ruleSettings.test.js), [levelTemplates.test.js](../../../frontend/src/lib/levelTemplates.test.js),
[PillEditor.test.jsx](../../../frontend/src/features/grade-rules/components/PillEditor.test.jsx),
[RuleSettingsEditor.test.jsx](../../../frontend/src/features/grade-rules/components/RuleSettingsEditor.test.jsx),
[ProfessorRules.test.jsx](../../../frontend/src/pages/student/ProfessorRules.test.jsx), [RulesTest.php](../../../backend/tests/Feature/Api/RulesTest.php), [RuleSettingsTest.php](../../../backend/tests/Feature/Api/RuleSettingsTest.php),
[RuleAfterLeavingTest.php](../../../backend/tests/Feature/Api/RuleAfterLeavingTest.php), [RuleMathTest.php](../../../backend/tests/Unit/RuleMathTest.php).

## 3. Trace: saving an edited rule

```mermaid
sequenceDiagram
    autonumber
    actor U as Owner
    participant E as useRuleEditor.js
    participant S as services/rules.js
    participant R as UpdateRuleRequest
    participant C as RuleController
    U->>E: Save
    E->>E: validate(): buildRuleFields (name, tags, schools, the tree)
    E->>E: getRuleChangeImpact(): do subjects use it, or is it a copy?
    alt used or a copy
        E-->>U: impact dialog (tasks that stop counting), Save or Save as new
    end
    E->>S: updateRule(id, fields, loadedAt)
    S->>R: PUT /api/rules/{id} with updatedAt
    R->>R: owner only, the fields, RuleMath (tree and multipliers), RuleSettings
    R->>C: update(), in one transaction
    alt a finalized class uses it
        C-->>E: 422, duplicate it to make changes
    else changed by someone else since it was loaded
        C-->>E: 409 with the current rule
        E-->>U: shows the newer rule, asks to edit again
    else
        C-->>E: 200 the saved rule
    end
```

1. [useRuleEditor.js:172-186](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L172-L186) `handleSave`: validate
   ([useRuleEditor.js:113-122](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L113-L122)), then, if classes use the rule or it
   is a copy, show the impact dialog first (lines 180-184).
2. [useRuleEditor.js:140-170](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L140-L170) `applyUpdate` sends the fields with
   `loadedAt`, the rule's `updatedAt` when the editor last loaded it.
3. The API checks the owner ([ComputationRulePolicy.php:41-44](../../../backend/app/Policies/ComputationRulePolicy.php#L41-L44)), then the name, the
   tree, the multipliers and the settings ([StoreRuleRequest.php:86-106](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php#L86-L106)).
4. [RuleController.php:75-91](../../../backend/app/Http/Controllers/RuleController.php#L75-L91), in one transaction:
   - holds the rule's classes, and refuses if any of them has a finalized term
     ([RuleController.php:125-138](../../../backend/app/Http/Controllers/RuleController.php#L125-L138))
   - reads the rule again with a lock; if it changed since it was loaded, answers **409** with the
     current rule
   - otherwise saves, with the multipliers **worked out on the server**
     ([RuleController.php:159-178](../../../backend/app/Http/Controllers/RuleController.php#L159-L178))
5. On 409 the editor shows the newer rule and asks the user to make their change again
   ([useRuleEditor.js:154-168](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L154-L168)).

**Deleting** ([RuleController.php:106-123](../../../backend/app/Http/Controllers/RuleController.php#L106-L123)): a rule in use needs a
replacement that exists, isn't the same rule, and that the owner can see
([DeleteRuleRequest.php:42-64](../../../backend/app/Http/Requests/Rule/DeleteRuleRequest.php#L42-L64)). Its classes move there and the rule is
deleted in the same transaction.

## 4. Decisions and why

- **Optimistic locking with `updatedAt` (409)** ([RuleController.php:71-91](../../../backend/app/Http/Controllers/RuleController.php#L71-L91)).
  - Why: two tabs or two people editing one rule must not silently overwrite each other.
- **A finalized term locks its rule** ([RuleController.php:125-138](../../../backend/app/Http/Controllers/RuleController.php#L125-L138)).
  - Why: a finalized term's grade depends on the rule. The classes are held until the change is
    saved, so none can be finalized in between.
- **The API re-checks the rule maths in PHP** ([RuleMath.php:5-11](../../../backend/app/Support/RuleMath.php#L5-L11)).
  - Why: so the API refuses a rule the editor wouldn't make.
- **Templates and class rules are read and copied, never changed**
  ([RuleController.php:24-28](../../../backend/app/Http/Controllers/RuleController.php#L24-L28), [ComputationRulePolicy.php:11-17](../../../backend/app/Policies/ComputationRulePolicy.php#L11-L17)).
- **Warn before a change that makes tasks stop counting**
  ([useRuleEditor.js:180-184](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L180-L184)).
  - Why: deleting a criterion doesn't delete its tasks, but they stop counting.
- **After a student leaves a class, their own subjects with that professor's rule get a copy of
  it** ([RuleCopies.php:30-54](../../../backend/app/Support/RuleCopies.php#L30-L54)).
  - Why: the professor's later changes then don't reach them, and the student can edit it.
- **Some criterion ids are refused** ([RuleMath.php:30-37](../../../backend/app/Support/RuleMath.php#L30-L37)).
  - Why: names such as `constructor` already mean something on every JavaScript object.
- **Settings are checked in PHP but applied in the browser** ([RuleSettings.php:5-11](../../../backend/app/Support/RuleSettings.php#L5-L11)).
  A rule with no settings grades as it did before settings existed.
- **One editor for students and professors** ([useRulesPath.js:1-9](../../../frontend/src/features/grade-rules/hooks/useRulesPath.js#L1-L9)).
- **The card preview choice is stored in this browser only** ([GradeRules.jsx:33-50](../../../frontend/src/pages/student/GradeRules.jsx#L33-L50)).
  - Why: it is a per-browser convenience, not the student's data.

## 5. Likely questions

<details>
<summary><b>"What stops two people overwriting each other's rule edits?"</b></summary>

- The editor sends the `updatedAt` it loaded; if the stored one differs, the API answers 409 with
  the current rule ([RuleController.php:79-86](../../../backend/app/Http/Controllers/RuleController.php#L79-L86))
- The editor shows the newer version instead of saving over it
</details>

<details>
<summary><b>"Can a student change the rule of a professor's class?"</b></summary>

- No: they can see it (it grades their class) and copy it, but only the owner can change it
  ([ComputationRulePolicy.php:41-44](../../../backend/app/Policies/ComputationRulePolicy.php#L41-L44))
- A change by the owner applies to every class that uses the rule
</details>

<details>
<summary><b>"Can a professor change the rule after the grades are final?"</b></summary>

- No: a finalized term in any class that uses it locks the rule, for editing and for deleting
  ([RuleController.php:125-138](../../../backend/app/Http/Controllers/RuleController.php#L125-L138))
- They can duplicate it and change the copy
</details>

<details>
<summary><b>"Why must the percentages add up to exactly 100%?"</b></summary>

- The grade is a weighted mean; weights that don't add up would make a perfect score more or
  less than 100%
- The editor moves the difference to the neighbour, so a level always adds up
  ([PillEditor.jsx:36-40](../../../frontend/src/features/grade-rules/components/PillEditor.jsx#L36-L40))
- The API refuses anything else ([RuleMath.php:46-54](../../../backend/app/Support/RuleMath.php#L46-L54))
</details>

<details>
<summary><b>"What if a request sends the right tree with false multipliers?"</b></summary>

- It is refused ([StoreRuleRequest.php:96-101](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php#L96-L101))
- And the saved multipliers are always the ones the server works out
  ([RuleController.php:159-178](../../../backend/app/Http/Controllers/RuleController.php#L159-L178))
</details>

<details>
<summary><b>"What happens to tasks when you delete a criterion?"</b></summary>

- They stay stored but stop counting; the dialog says how many before saving
  ([grade-maths.md](grade-maths.md) §5)
</details>

## 6. Security and QA notes

- **Parents can't see any rule**; others see only their own, the templates, and their classes' rules
  ([ComputationRulePolicy.php:29-39](../../../backend/app/Policies/ComputationRulePolicy.php#L29-L39)). A rule the user can't see is a 404.
- **The browser's checks can be skipped**; the API repeats them (names, lengths, the tree, the
  settings), and saves only the parts of a rule the app knows.
- **Rules saved before a check existed** can be found with `php artisan rules:check`
  ([SavedRules.php:8-15](../../../backend/app/Support/SavedRules.php#L8-L15)).
- **Tests:** `RulesTest.php` (owner only, 409, duplicate names, delete with replacement),
  `RuleSettingsTest.php`, `RuleAfterLeavingTest.php`, `RuleMathTest.php`; `rules.test.js` for the
  editor's maths; `PillEditor.test.jsx` (splitting, the arrow keys, dragging).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/student/GradeRules.jsx` | 27 | 23 | Marco C. Liu, 2026-10-07 (then Jun Mari Manla, 25; Lian Dumangas, 1) |
| `pages/student/RuleDetailPage.jsx` | 34 | 31 | Jun Mari Manla, 2026-10-25 (Lian Dumangas, 2) |
| `features/grade-rules/components/PillEditor.jsx` | 10 | 7 | Marco C. Liu, 2026-10-07 (then Jun Mari Manla, 9) |
| `PillLevel.jsx`, `RuleCard.jsx`, `DeleteRuleDialog.jsx` | 14, 13, 16 | 13, 11, 14 | Jun Mari Manla, 2026-10-25 (Lian Dumangas, 1 in each of the last two) |
| `features/grade-rules/hooks/useRuleEditor.js` | 12 | all | Jun Mari Manla, 2026-11-13 |
| `RuleSettingsEditor.jsx` | 3 | all | Jun Mari Manla, 2026-12-02 |
| `backend/.../RuleController.php`, `StoreRuleRequest.php`, `ComputationRulePolicy.php` | 9, 5, 2 | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../RuleCopies.php`, `LevelTemplateSeeder.php` | 1, 1 | all | Jun Mari Manla, 2026-12-25 and 2026-12-02 |

The pill editor was started by Marco C. Liu: both authors should know how it works.

## 8. Self-check

- [ ] Give the save trace, including the impact dialog, the finalized lock and the 409.
- [ ] Explain optimistic locking with `updatedAt`.
- [ ] Say who may see, change, copy and delete a rule.
- [ ] Say why the API checks the rule maths when the editor already does.
- [ ] Explain what happens to a used rule's classes when it is deleted.
- [ ] Say what happens to a student's own subject when they leave the class its rule came from.

[↑ Back to the top](#grading-rules-featuresgrade-rules) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)

# Grading rules (`features/grade-rules/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/grade-rules/`, `frontend/src/pages/student/GradeRules.jsx`, `frontend/src/pages/student/RuleDetailPage.jsx`, `frontend/src/services/rules.js`, `backend/app/Http/Controllers/RuleController.php`, `backend/app/Http/Requests/Rule/`, `backend/app/Policies/ComputationRulePolicy.php`, `backend/app/Support/RuleMath.php`, `backend/app/Support/RuleSettings.php`
- Owner: see [README](../README.md#who-owns-what)

The maths of a rule (share units, effective shares) is in [grade-maths.md](grade-maths.md).
This chapter is the editor and the API around it.

## 1. What it does

- **Grade Rules** lists the rules the user can use: their own, the built-in templates, and the
  rules of their classes, each as a card with a bar, pie or table preview.
- The **rule page** shows one rule; its owner can edit it with the **pill editor** (criteria,
  subcriteria and percentages that always add up to 100%) and the **settings** (conversion,
  rounding, passing grade, …).
- Students and professors share the same pages: `/student/rules` and `/professor/rules`
  ([useRulesPath.js:1-8](../../../frontend/src/features/grade-rules/hooks/useRulesPath.js#L1-L8)).
- A rule that subjects use asks before saving, and says which tasks would stop counting.
- Deleting a used rule moves its classes to a replacement first.

## 2. Where the code is

| File | Role |
| --- | --- |
| [GradeRules.jsx](../../../frontend/src/pages/student/GradeRules.jsx), [RuleDetailPage.jsx](../../../frontend/src/pages/student/RuleDetailPage.jsx) | The list page and the rule page |
| [useRuleEditor.js](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js) | The editor's state, validation, save, save as new, the impact dialog, the 409 |
| [PillEditor.jsx](../../../frontend/src/features/grade-rules/components/PillEditor.jsx), [PillLevel.jsx](../../../frontend/src/features/grade-rules/components/PillLevel.jsx) | The pill editor |
| [RuleSettingsEditor.jsx](../../../frontend/src/features/grade-rules/components/RuleSettingsEditor.jsx) | The rule's settings |
| [RuleCard.jsx](../../../frontend/src/features/grade-rules/components/RuleCard.jsx), [RuleBar.jsx](../../../frontend/src/features/grade-rules/components/RuleBar.jsx), [RulePieChart.jsx](../../../frontend/src/features/grade-rules/components/RulePieChart.jsx), [RuleHierarchyTable.jsx](../../../frontend/src/features/grade-rules/components/RuleHierarchyTable.jsx) | The previews |
| [RuleDialog.jsx](../../../frontend/src/features/grade-rules/components/RuleDialog.jsx), [DeleteRuleDialog.jsx](../../../frontend/src/features/grade-rules/components/DeleteRuleDialog.jsx) | The impact and delete dialogs |
| [rules.js](../../../frontend/src/services/rules.js) (services) | `fetchRules`, `createRule`, `updateRule`, `duplicateRule`, `deleteRule` |
| [RuleController.php](../../../backend/app/Http/Controllers/RuleController.php) | List, show, create, update (with 409), duplicate, delete |
| [StoreRuleRequest.php](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php), [UpdateRuleRequest.php](../../../backend/app/Http/Requests/Rule/UpdateRuleRequest.php) | The checks, including the rule maths |
| [ComputationRulePolicy.php](../../../backend/app/Policies/ComputationRulePolicy.php) | Who may see, change, delete or copy a rule |

Tests: [rules.test.js](../../../frontend/src/lib/rules.test.js),
[ruleSettings.test.js](../../../frontend/src/lib/ruleSettings.test.js),
[RuleSettingsEditor.test.jsx](../../../frontend/src/features/grade-rules/components/RuleSettingsEditor.test.jsx),
[RulesTest.php](../../../backend/tests/Feature/Api/RulesTest.php),
[RuleSettingsTest.php](../../../backend/tests/Feature/Api/RuleSettingsTest.php),
[RuleMathTest.php](../../../backend/tests/Unit/RuleMathTest.php).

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
    R->>C: update()
    alt changed by someone else since it was loaded
        C-->>E: 409 with the current rule
        E-->>U: shows the newer rule, asks to edit again
    else
        C-->>E: 200 the saved rule
    end
```

1. [useRuleEditor.js:158-172](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L158-L172)
   `handleSave`: validate ([useRuleEditor.js:104-112](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L104-L112)),
   then, if classes use the rule or it is a copy, show the impact dialog first (lines 166-169).
2. [useRuleEditor.js:126-156](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L126-L156)
   `applyUpdate` sends the fields with `loadedAt`, the rule's `updatedAt` when the editor opened it.
3. The API checks the owner ([ComputationRulePolicy.php:42-45](../../../backend/app/Policies/ComputationRulePolicy.php#L42-L45)),
   then the tree, the multipliers and the settings
   ([StoreRuleRequest.php:75-96](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php#L75-L96)).
4. [RuleController.php:71-83](../../../backend/app/Http/Controllers/RuleController.php#L71-L83): if the
   rule changed since it was loaded, answer **409** with the current rule; otherwise save.
5. On 409 the editor shows the newer rule and asks the user to make their change again
   ([useRuleEditor.js:140-154](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L140-L154)).

## 4. Decisions and why

- **Optimistic locking with `updatedAt` (409)** ([RuleController.php:67-83](../../../backend/app/Http/Controllers/RuleController.php#L67-L83)).
  - Why: two tabs or two people editing one rule must not silently overwrite each other.
- **The API re-checks the rule maths in PHP** ([StoreRuleRequest.php:85-90](../../../backend/app/Http/Requests/Rule/StoreRuleRequest.php#L85-L90)).
  - Why: a hand-made request could send multipliers that don't match the tree.
- **Templates and class rules are read and copied, never changed**
  ([RuleController.php:20-24](../../../backend/app/Http/Controllers/RuleController.php#L20-L24),
  [ComputationRulePolicy.php:29-45](../../../backend/app/Policies/ComputationRulePolicy.php#L29-L45)).
  - Why: one student's edit must not change everyone's grades.
- **Warn before a change that makes tasks stop counting**
  ([useRuleEditor.js:166-169](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L166-L169)).
  - Why: deleting a criterion doesn't delete tasks, but they stop counting.
- **Deleting a used rule moves its classes to a replacement in the same transaction**
  ([RuleController.php:108-124](../../../backend/app/Http/Controllers/RuleController.php#L108-L124)).
- **One editor for students and professors** ([useRulesPath.js](../../../frontend/src/features/grade-rules/hooks/useRulesPath.js)).
  - Why: the rule is the same thing for both; only the address differs.
- **The card preview choice is stored in this browser only** ([GradeRules.jsx:32-44](../../../frontend/src/pages/student/GradeRules.jsx#L32-L44)).

## 5. Likely questions

<details>
<summary><b>"What stops two people overwriting each other's rule edits?"</b></summary>

- The editor sends the `updatedAt` it loaded; if the stored one differs, the API answers 409 with
  the current rule ([RuleController.php:74-79](../../../backend/app/Http/Controllers/RuleController.php#L74-L79))
- The editor shows the newer version instead of saving over it
</details>

<details>
<summary><b>"Can a student change the rule of a professor's class?"</b></summary>

- No: they can see it (it grades their class) and copy it, but only the owner can change it
  ([ComputationRulePolicy.php:42-45](../../../backend/app/Policies/ComputationRulePolicy.php#L42-L45))
- A change by the owner applies to every class that uses the rule
</details>

<details>
<summary><b>"Why must the percentages add up to exactly 100%?"</b></summary>

- The grade is a weighted mean; weights that don't add up would make a perfect score more or
  less than 100%
- The editor makes it impossible; the API refuses anything else ([RuleMath.php:32](../../../backend/app/Support/RuleMath.php#L32))
</details>

<details>
<summary><b>"What happens to tasks when you delete a criterion?"</b></summary>

- They stay stored but stop counting; the dialog says how many before saving
  ([grade-maths.md](grade-maths.md) §5)
</details>

## 6. Security and QA notes

- **Parents can't see any rule**; others see only their own, the templates, and their classes' rules
  ([ComputationRulePolicy.php:29-40](../../../backend/app/Policies/ComputationRulePolicy.php#L29-L40)).
- **The browser's checks can be skipped**; the API repeats them (names, lengths, the tree, the settings).
- **Tests:** `RulesTest.php` (owner only, 409, duplicate names, delete with replacement),
  `RuleSettingsTest.php`, `RuleMathTest.php`; `rules.test.js` for the editor's maths.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/student/GradeRules.jsx` | 25 | 21 | Marco C. Liu, 2026-10-07 (then Jun Mari Manla, 23; Lian Dumangas, 1) |
| `pages/student/RuleDetailPage.jsx` | 29 | 26 | Jun Mari Manla, 2026-10-25 (Lian Dumangas, 2) |
| `features/grade-rules/components/PillEditor.jsx` | 9 | 6 | Marco C. Liu, 2026-10-07 (then Jun Mari Manla, 8) |
| `features/grade-rules/hooks/useRuleEditor.js` | 9 | 9 | Jun Mari Manla, 2026-11-13 |
| `RuleSettingsEditor.jsx` | 1 | 1 | Jun Mari Manla, 2026-12-02 |
| `backend/.../RuleController.php`, `StoreRuleRequest.php` | 3, 2 | all | Jun Mari Manla, 2026-11-30 |

The pill editor was started by Marco C. Liu: both authors should know how it works.

## 8. Self-check

- [ ] Give the save trace, including the impact dialog and the 409.
- [ ] Explain optimistic locking with `updatedAt`.
- [ ] Say who may see, change, copy and delete a rule.
- [ ] Say why the API checks the rule maths when the editor already does.
- [ ] Explain what happens to a used rule's classes when it is deleted.

<?php

/*
| The QA test site (SPEC.md §2, docs/qa/SETUP.md). Read through config(), not
| env(), so it still works after `php artisan optimize` caches the settings.
| Nothing here is used when APP_ENV=production.
*/

return [

    // The testers' last names, comma-separated: each becomes a QA tester whose
    // emails are <lastname>.<role>@qa.test.
    'testers' => env('QA_TESTERS', ''),

    // The roles every tester tests, comma-separated. Only roles whose
    // workspace exists belong here (T-JM-45): today, `student`.
    'roles' => env('QA_ROLES', 'student'),

    // The password QaSeeder gives the accounts it makes (the administrators).
    // Never in the repository.
    'password' => env('QA_PASSWORD'),

    // The QA task list (T-JM-46), read by `qa:reset` and `qa:tasks-load`.
    'tasks_file' => env('QA_TASKS_FILE', base_path('../docs/qa/TASKS.md')),

];

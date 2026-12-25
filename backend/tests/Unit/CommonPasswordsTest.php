<?php

use App\Support\CommonPasswords;

it('knows a common password, also with numbers or signs added', function (string $password) {
    expect(CommonPasswords::has($password))->toBeTrue();
})->with([
    'password', 'Password123!', '123Password!', 'Pass#word1', 'P@ssw0rd1!', 'Qwerty#2026', 'Iloveyou143!',
    'Admin@1234', 'Abc123!!', 'Aa123456!', '1Q2w3e4r!', 'CompUGrade#1', 'Welcome2026!',
]);

it('takes any other', function (string $password) {
    expect(CommonPasswords::has($password))->toBeFalse();
})->with([
    'Maroon#123', 'Recover#2026', 'Passwordless-Gate7', 'My dragon eats 3 mangoes!', 'xK9#mPq2vL', '#4821-9037-A', 'Ñandú#2026x',
]);

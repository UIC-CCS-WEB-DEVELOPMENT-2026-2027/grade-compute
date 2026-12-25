<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * The most common passwords (spec/features.md F1). People meet the rules by adding a
 * capital, a number and a sign to one of these ("Password123!"), and so do the
 * lists used to guess passwords, so what was added is taken off before comparing.
 */
class CommonPasswords
{
    /** Common on their own: letters only, in lowercase. */
    private const WORDS = [
        // The usual top of every published list, and what the app's own people might pick.
        'password', 'passwords', 'pass', 'passw', 'passwd', 'passcode', 'passphrase', 'mypassword', 'newpassword',
        'secret', 'letmein', 'welcome', 'admin', 'administrator', 'root', 'user', 'username', 'guest', 'test',
        'testing', 'tester', 'default', 'changeme', 'login', 'access', 'master', 'hello', 'whatever', 'nothing',
        'compugrade', 'grade', 'grades', 'student', 'students', 'teacher', 'professor', 'parent', 'school',
        'college', 'university', 'class', 'classroom', 'computer', 'internet', 'samsung', 'google', 'facebook',
        'philippines', 'pilipinas', 'pinoy', 'pinay', 'manila', 'davao', 'cebu', 'mahalkita', 'mahalko', 'mahal',
        // Keyboard rows.
        'qwerty', 'qwertyuiop', 'qwertyui', 'qwertyu', 'qwert', 'qwer', 'qwe', 'qaz', 'qazwsx', 'qazwsxedc',
        'wsx', 'zaq', 'zaqwsx', 'zxc', 'zxcv', 'zxcvb', 'zxcvbn', 'zxcvbnm', 'asd', 'asdf', 'asdfg', 'asdfgh',
        'asdfghj', 'asdfghjk', 'asdfghjkl', 'asdasd', 'qweasd', 'qweasdzxc', 'qweqwe', 'azerty', 'abcd', 'abcde',
        'abcdef', 'abcdefg', 'abcdefgh', 'aaaa', 'aaaaa', 'aaaaaa', 'aaaaaaaa',
        // Words and names.
        'iloveyou', 'iloveyouso', 'iloveme', 'ilovegod', 'love', 'lovely', 'loveme', 'lover', 'loveyou',
        'sunshine', 'princess', 'prince', 'dragon', 'monkey', 'football', 'baseball', 'basketball', 'soccer',
        'hockey', 'superman', 'batman', 'spiderman', 'pokemon', 'pikachu', 'naruto', 'starwars', 'minecraft',
        'roblox', 'fortnite', 'freedom', 'shadow', 'killer', 'trustno', 'jordan', 'michael', 'jennifer',
        'jessica', 'michelle', 'daniel', 'andrew', 'joshua', 'ashley', 'nicole', 'anthony', 'charlie', 'thomas',
        'robert', 'matthew', 'george', 'hunter', 'buster', 'tigger', 'ginger', 'pepper', 'cookie', 'chocolate',
        'cheese', 'banana', 'orange', 'flower', 'butterfly', 'summer', 'winter', 'spring', 'autumn', 'january',
        'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
        'monday', 'friday', 'sunday', 'angel', 'angels', 'jesus', 'jesuschrist', 'christ', 'god', 'blessed',
        'family', 'forever', 'friends', 'babygirl', 'baby', 'honey', 'sweetie', 'lovelove', 'computer', 'money',
        'mustang', 'ferrari', 'liverpool', 'chelsea', 'arsenal', 'barcelona', 'liverpoolfc', 'blink', 'purple',
        'yellow', 'silver', 'golden', 'diamond', 'crystal', 'phoenix', 'maverick', 'cowboy', 'eagle', 'tiger',
    ];

    /** Common as they are, with their numbers. */
    private const WITH_NUMBERS = [
        'abc123', 'abc1234', 'abc12345', 'abc123456', 'aa123456', 'aa12345678', 'a123456', 'a1234567', 'a12345678',
        'a123456789', 'a1234567890', '123456a', '1234567a', '12345678a', '123456789a', '1q2w3e', '1q2w3e4r',
        '1q2w3e4r5t', '1qaz2wsx', '1qaz2wsx3edc', 'q1w2e3', 'q1w2e3r4', 'q1w2e3r4t5', 'a1b2c3', 'a1b2c3d4',
        '1a2b3c', '1a2b3c4d', '123abc', '1234abcd', '123qwe', '1234qwer', '123asd', 'q12345678', 'q123456789',
        'q1234567', 'p12345678', 'p123456789', 'x12345678',
    ];

    /** Letters people write as a number or a sign. */
    private const WRITTEN_AS = ['@' => 'a', '4' => 'a', '3' => 'e', '1' => 'i', '!' => 'i', '0' => 'o', '$' => 's', '5' => 's', '7' => 't'];

    public static function has(string $password): bool
    {
        $password = Str::lower($password);
        // "Pass#word1" without what was added anywhere, and "P@ssw0rd1!" without what
        // was added around it, read as letters.
        $core = preg_replace('/^[^a-z@$]+|[^a-z]+$/', '', $password);

        return in_array(preg_replace('/[^a-z]/', '', $password), self::WORDS, true)
            || in_array(preg_replace('/[^a-z]/', '', strtr($core, self::WRITTEN_AS)), self::WORDS, true)
            || in_array(preg_replace('/[^a-z0-9]/', '', $password), self::WITH_NUMBERS, true);
    }
}

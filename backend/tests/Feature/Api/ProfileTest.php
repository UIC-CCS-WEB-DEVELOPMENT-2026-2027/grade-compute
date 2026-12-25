<?php

// The Settings profile and photo (spec/api.md §5.2, F14).

use App\Http\Requests\Profile\UpdateProfilePhotoRequest;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->user = User::factory()->create(['name' => 'Ana Reyes', 'email' => 'ana@student.edu']);
    $this->profile = Profile::factory()->create([
        'user_id' => $this->user->id,
        'program_section' => 'BSIT-2A',
    ]);
});

/** A small real image as a data URL, drawn with GD. */
function imageDataUrl(string $type = 'png'): string
{
    $image = imagecreatetruecolor(4, 4);
    ob_start();
    match ($type) {
        'png' => imagepng($image),
        'jpeg' => imagejpeg($image),
        'webp' => imagewebp($image),
        'gif' => imagegif($image),
    };
    $bytes = ob_get_clean();

    return "data:image/$type;base64,".base64_encode($bytes);
}

describe('GET /api/profile', function () {
    it('returns the profile with the account\'s name and email', function () {
        $this->actingAs($this->user)->getJson('/api/profile')
            ->assertOk()
            ->assertExactJson(['data' => [
                'name' => 'Ana Reyes',
                'email' => 'ana@student.edu',
                'username' => null,
                'phone' => null,
                'studentNumber' => null,
                'program' => null,
                'yearLevel' => null,
                'programSection' => 'BSIT-2A',
                'bio' => null,
                'hasPhoto' => false,
                'emailNotifications' => true,
                'systemNotifications' => true,
                'gradeNotifications' => true,
                'displayPreferences' => [],
            ]]);
    });

    it('makes the profile of an account that has none, with the toggles on', function () {
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.emailNotifications', true);
        expect($user->profile()->count())->toBe(1);
    });

    it('needs a signed-in user', function () {
        $this->getJson('/api/profile')->assertUnauthorized();
    });
});

describe('PATCH /api/profile', function () {
    it('changes only the fields sent', function () {
        $this->actingAs($this->user)->patchJson('/api/profile', [
            'name' => '  Ana M. Reyes ',
            'username' => 'anareyes',
            'yearLevel' => '2nd Year',
            'gradeNotifications' => false,
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Ana M. Reyes')
            ->assertJsonPath('data.username', 'anareyes')
            ->assertJsonPath('data.yearLevel', '2nd Year')
            ->assertJsonPath('data.programSection', 'BSIT-2A')
            ->assertJsonPath('data.gradeNotifications', false)
            ->assertJsonPath('data.emailNotifications', true);

        expect($this->user->fresh()->name)->toBe('Ana M. Reyes')
            ->and($this->profile->fresh()->year_level)->toBe('2nd Year');
    });

    it('clears a field sent as null', function () {
        $this->actingAs($this->user)->patchJson('/api/profile', ['programSection' => null])
            ->assertOk()
            ->assertJsonPath('data.programSection', null);
    });

    it('checks each column\'s length', function (string $field, int $length) {
        $this->actingAs($this->user)->patchJson('/api/profile', [$field => str_repeat('a', $length + 1)])
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", "Use $length characters or fewer.");
        $this->actingAs($this->user)->patchJson('/api/profile', [$field => str_repeat('b', $length)])
            ->assertOk();
    })->with([
        ['name', 100], ['username', 30], ['phone', 30], ['studentNumber', 30],
        ['program', 100], ['yearLevel', 30], ['programSection', 30], ['bio', 500],
    ]);

    it('keeps the name required', function () {
        $this->actingAs($this->user)->patchJson('/api/profile', ['name' => ''])
            ->assertUnprocessable()
            ->assertJsonPath('errors.name.0', 'Full name is required.');
    });

    it('keeps a name and every other field but the bio on one line', function () {
        $this->actingAs($this->user)->patchJson('/api/profile', [
            'name' => "Ana\t=1+1\r\n  Reyes", 'programSection' => "BSIT\u{2028}2A", 'bio' => "Line one\nLine two",
        ])->assertOk()
            ->assertJsonPath('data.name', 'Ana =1+1 Reyes')
            ->assertJsonPath('data.programSection', 'BSIT 2A')
            ->assertJsonPath('data.bio', "Line one\nLine two");
    });

    it('refuses a username someone else has, but keeps the user\'s own', function () {
        Profile::factory()->create(['username' => 'taken']);
        $this->profile->update(['username' => 'mine']);

        $this->actingAs($this->user)->patchJson('/api/profile', ['username' => 'taken'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.username.0', 'This username is taken.');
        $this->actingAs($this->user)->patchJson('/api/profile', ['username' => 'mine'])
            ->assertOk();
    });

    it('can\'t change the email, the role or another user', function () {
        $other = User::factory()->create();

        $this->actingAs($this->user)->patchJson('/api/profile', [
            'email' => 'new@student.edu',
            'role' => 'professor',
            'user_id' => $other->id,
        ])->assertOk();

        expect($this->user->fresh()->email)->toBe('ana@student.edu')
            ->and($this->user->fresh()->role)->toBe('student')
            ->and($this->profile->fresh()->user_id)->toBe($this->user->id);
    });
});

describe('display preferences (F21)', function () {
    it('starts as an empty object, every option at its default', function () {
        $response = $this->actingAs($this->user)->getJson('/api/profile')->assertOk();

        expect($response->getContent())->toContain('"displayPreferences":{}');
    });

    it('saves Easier reading and turns it off again', function () {
        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => ['reading' => 'easier']])
            ->assertOk()
            ->assertJsonPath('data.displayPreferences.reading', 'easier');
        expect($this->profile->fresh()->display_preferences)->toBe(['reading' => 'easier']);

        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => ['reading' => null]])
            ->assertOk()
            ->assertJsonMissingPath('data.displayPreferences.reading');
        expect($this->profile->fresh()->display_preferences)->toBeNull();
    });

    it('keeps the options not sent', function () {
        $this->profile->update(['display_preferences' => ['reading' => 'easier']]);

        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => [], 'bio' => 'Hi'])
            ->assertOk()
            ->assertJsonPath('data.displayPreferences.reading', 'easier');
    });

    it('saves Simple view beside Easier reading, and clears only it', function () {
        $this->profile->update(['display_preferences' => ['reading' => 'easier']]);

        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => ['view' => 'simple']])
            ->assertOk()
            ->assertJsonPath('data.displayPreferences', ['reading' => 'easier', 'view' => 'simple']);

        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => ['view' => null]])
            ->assertOk();
        expect($this->profile->fresh()->display_preferences)->toBe(['reading' => 'easier']);
    });

    it('refuses an option or value that doesn\'t exist', function (mixed $sent, string $key) {
        $this->actingAs($this->user)
            ->patchJson('/api/profile', ['displayPreferences' => $sent])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$key => "This display setting isn't available."]);
        expect($this->profile->fresh()->display_preferences)->toBeNull();
    })->with([
        'an unknown option' => [['theme' => 'dark'], 'displayPreferences'],
        'an unknown value' => [['reading' => 'huge'], 'displayPreferences.reading'],
        'an unknown view' => [['view' => 'tiny'], 'displayPreferences.view'],
        'not an object' => ['easier', 'displayPreferences'],
    ]);
});

describe('the photo', function () {
    it('saves a JPEG, PNG or WebP and returns it as a data URL', function (string $type) {
        $photo = imageDataUrl($type);

        $this->actingAs($this->user)->putJson('/api/profile/photo', ['photo' => $photo])
            ->assertOk()
            ->assertJsonPath('data.hasPhoto', true);
        $this->actingAs($this->user)->getJson('/api/profile/photo')
            ->assertOk()
            ->assertExactJson(['data' => ['photo' => $photo]]);
    })->with(['jpeg', 'png', 'webp']);

    it('refuses what isn\'t a readable JPEG, PNG or WebP', function (string $photo) {
        $this->actingAs($this->user)->putJson('/api/profile/photo', ['photo' => $photo])
            ->assertUnprocessable()
            ->assertJsonPath('errors.photo.0', "That image couldn't be read. Try another file.");
    })->with([
        'a GIF' => fn () => imageDataUrl('gif'),
        'text, not an image' => 'data:image/png;base64,'.base64_encode('not an image'),
        'a PNG labelled JPEG' => fn () => str_replace('image/png', 'image/jpeg', imageDataUrl('png')),
        'not a data URL' => 'https://example.com/photo.png',
        'nothing' => '',
    ]);

    it('refuses a photo over 300 KB', function () {
        $photo = 'data:image/png;base64,'.str_repeat('A', UpdateProfilePhotoRequest::MAX_LENGTH);

        $this->actingAs($this->user)->putJson('/api/profile/photo', ['photo' => $photo])
            ->assertUnprocessable()
            ->assertJsonPath('errors.photo.0', 'This photo is too large.');
    });

    it('answers 404 when there is no photo, and deletes one', function () {
        $this->actingAs($this->user)->getJson('/api/profile/photo')->assertNotFound();

        $this->profile->update(['photo' => imageDataUrl()]);
        $this->actingAs($this->user)->deleteJson('/api/profile/photo')->assertNoContent();

        expect($this->profile->fresh()->photo)->toBeNull();
        $this->actingAs($this->user)->getJson('/api/profile/photo')->assertNotFound();
    });
});

describe('who may call it', function () {
    it('only ever touches the caller\'s own profile', function () {
        $other = User::factory()->create();
        $otherProfile = Profile::factory()->create(['user_id' => $other->id, 'bio' => 'theirs']);

        $this->actingAs($this->user)->patchJson('/api/profile', ['bio' => 'mine'])->assertOk();

        expect($otherProfile->fresh()->bio)->toBe('theirs');
    });

    it('is open to every role', function (string $role) {
        $user = User::factory()->create(['role' => $role]);

        $this->actingAs($user)->getJson('/api/profile')->assertOk();
    })->with(['student', 'professor', 'parent']);
});

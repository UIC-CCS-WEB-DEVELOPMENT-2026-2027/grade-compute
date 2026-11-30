<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePhotoController;
use Illuminate\Support\Facades\Route;

// The API (spec/api.md §5). Every route here is under /api, behind the `api`
// middleware group: Sanctum's cookie sign-in and 60 requests a minute per user.

// Sign-in and account (§5.1)
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

// Signed in, with a usable account (spec/api.md §2). A pending professor or an
// account that must change its password can only reach the routes
// EnsureAccountIsUsable::ALWAYS_ALLOWED names.
Route::middleware(['auth:sanctum', 'account'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/user', [AuthController::class, 'show'])->name('user.show');

    // Settings: profile and photo (§5.2)
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::get('/profile/photo', [ProfilePhotoController::class, 'show']);
    Route::put('/profile/photo', [ProfilePhotoController::class, 'update']);
    Route::delete('/profile/photo', [ProfilePhotoController::class, 'destroy']);
});

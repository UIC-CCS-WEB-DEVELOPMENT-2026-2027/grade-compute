@extends('mail.layout')

@section('title', 'Reset your CompUGrade password')

@section('content')
        <h1 style="margin: 0 0 8px; font-size: 20px;">Reset your password</h1>
        <p style="margin: 0 0 24px;">Someone asked to reset the password of the CompUGrade account that uses this email.</p>
        <p style="margin: 0 0 24px;"><a href="{{ $url }}" style="display: inline-block; padding: 12px 20px; background: #3c64a1; color: #ffffff; border-radius: 8px; font-weight: bold; text-decoration: none;">Choose a new password</a></p>
        <p style="margin: 0 0 16px;">This link works once, for {{ $minutes }} minutes.</p>
        <p style="margin: 0; color: #6b625e; font-size: 14px;">Didn't ask for this? You can ignore this email. Your password stays the same.</p>
@endsection

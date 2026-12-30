@extends('mail.layout')

@section('title', 'Your CompUGrade code')

@section('content')
        <h1 style="margin: 0 0 8px; font-size: 20px;">Your code</h1>
        <p style="margin: 0 0 16px; font-size: 32px; font-weight: bold; letter-spacing: 6px;">{{ $code }}</p>
        <p style="margin: 0 0 16px;">Type it on the CompUGrade page where you asked for it. It works for {{ $minutes }} minutes.</p>
        <p style="margin: 0 0 16px;">Don't give this code to anyone. CompUGrade will never ask you for it.</p>
        <p style="margin: 0; color: #6b625e; font-size: 14px;">Didn't ask for a code? Someone may have typed your email by mistake. You can ignore this email.</p>
@endsection

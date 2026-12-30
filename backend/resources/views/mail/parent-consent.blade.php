@extends('mail.layout')

@section('title', 'A student needs your agreement')

@section('content')
        <h1 style="margin: 0 0 8px; font-size: 20px;">A student needs your agreement</h1>
        <p style="margin: 0 0 16px;">A student under 18 gave this email as their parent's or guardian's. They need your agreement to use CompUGrade, an app for following school grades.</p>
        <p style="margin: 0 0 24px;">Open the link to see who it is and what CompUGrade keeps.</p>
        <p style="margin: 0 0 24px;"><a href="{{ $url }}" style="display: inline-block; padding: 12px 20px; background: #3c64a1; color: #ffffff; border-radius: 8px; font-weight: bold; text-decoration: none;">See the request</a></p>
        <p style="margin: 0 0 16px;">This link works for {{ $days }} {{ Str::plural('day', $days) }}. After you agree, it also takes your agreement back, so keep this email.</p>
        <p style="margin: 0; color: #6b625e; font-size: 14px;">If you don't know this student, open the link and choose "I don't agree".</p>
@endsection

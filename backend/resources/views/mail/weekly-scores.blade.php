@extends('mail.layout')

@section('title', 'New scores')

@section('content')
        <h1 style="margin: 0 0 8px; font-size: 20px;">New scores</h1>
        <p style="margin: 0 0 24px;">New scores were posted for a student you follow. Sign in to see them.</p>
        <p style="margin: 0 0 24px;"><a href="{{ $url }}" style="display: inline-block; padding: 12px 20px; background: #3c64a1; color: #ffffff; border-radius: 8px; font-weight: bold; text-decoration: none;">See the scores</a></p>
        <p style="margin: 0; font-size: 14px;"><a href="{{ $stopUrl }}" style="color: #6b625e;">Stop these emails</a></p>
@endsection

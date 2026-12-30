@extends('mail.layout')

@section('title', 'Your CompUGrade password was changed')

@section('content')
        <h1 style="margin: 0 0 8px; font-size: 20px;">Your password was changed</h1>
        <p style="margin: 0 0 16px;">The password of the CompUGrade account that uses this email was just changed with a link sent here.</p>
        <p style="margin: 0;">Wasn't it you? Choose "Forgot password?" on the log-in page to set a new one, and secure your email account too: whoever changed it could read this inbox.</p>
@endsection

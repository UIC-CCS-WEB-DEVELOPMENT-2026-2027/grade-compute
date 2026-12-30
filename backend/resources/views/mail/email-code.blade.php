{{-- Emails can't use the app's stylesheet: mail apps read only styles written on each element. --}}
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your CompUGrade code</title>
</head>
<body style="margin: 0; padding: 24px; background: #f6f5f3; color: #2b2523; font-family: Arial, sans-serif; font-size: 16px; line-height: 1.5;">
    <div style="max-width: 480px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 12px;">
        <p style="margin: 0 0 24px; font-weight: bold;">CompUGrade</p>
        <h1 style="margin: 0 0 8px; font-size: 20px;">Your code</h1>
        <p style="margin: 0 0 16px; font-size: 32px; font-weight: bold; letter-spacing: 6px;">{{ $code }}</p>
        <p style="margin: 0 0 16px;">Type it on the CompUGrade page where you asked for it. It works for {{ $minutes }} minutes.</p>
        <p style="margin: 0 0 16px;">Don't give this code to anyone. CompUGrade will never ask you for it.</p>
        <p style="margin: 0; color: #6b625e; font-size: 14px;">Didn't ask for a code? Someone may have typed your email by mistake. You can ignore this email.</p>
    </div>
</body>
</html>

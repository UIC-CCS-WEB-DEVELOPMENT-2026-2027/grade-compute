{{-- Emails can't use the app's stylesheet: mail apps read only styles written on each element. --}}
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title')</title>
</head>
<body style="margin: 0; padding: 24px; background: #f6f5f3; color: #2b2523; font-family: Arial, sans-serif; font-size: 16px; line-height: 1.5;">
    <div style="max-width: 480px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 12px;">
        <p style="margin: 0 0 24px; font-weight: bold;">CompUGrade</p>
        @yield('content')
    </div>
</body>
</html>

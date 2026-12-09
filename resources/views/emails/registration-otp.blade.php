<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify Your Email - {{ config('app.name', 'Newbie Service') }}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
                    <tr>
                        <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 32px;text-align:left;">
                            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.3px;">
                                {{ config('app.name', 'Newbie Service') }}
                            </h1>
                            <p style="margin:6px 0 0;color:#ede9fe;font-size:13px;">
                                Email Verification OTP
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">
                                Hello {{ \Illuminate\Support\Str::title($name) }},
                            </h2>
                            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                                Use the 6-digit OTP below to verify your email address and complete your account registration. This code is valid for <strong>10 minutes</strong>.
                            </p>

                            <div style="background-color:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:20px;text-align:center;margin-bottom:24px;">
                                <span style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#5b21b6;">
                                    {{ $otp }}
                                </span>
                            </div>

                            <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                                If you did not try to create an account, you can safely ignore this email.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #f1f5f9;font-size:12px;color:#94a3b8;">
                            &copy; {{ date('Y') }} {{ config('app.name', 'Newbie Service') }}. All rights reserved.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Staff Account Created - {{ config('app.name', 'Newbie Service') }}</title>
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
                                Admin Team &amp; Staff Access
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">
                                Welcome, {{ $staff->name }}!
                            </h2>
                            <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
                                An administrator has created your staff account on <strong>{{ config('app.name', 'Newbie Service') }}</strong>.
                            </p>

                            <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                                <tr>
                                    <td style="padding:16px;">
                                        <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;">
                                            Account Summary
                                        </p>
                                        <p style="margin:0 0 6px;font-size:13px;color:#334155;">
                                            <strong>Login Email:</strong> {{ $staff->email }}
                                        </p>
                                        @if(!empty($moduleLabels))
                                            <p style="margin:0;font-size:13px;color:#334155;">
                                                <strong>Assigned Modules:</strong> {{ implode(', ', $moduleLabels) }}
                                            </p>
                                        @endif
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#64748b;">
                                Use your registered email and the password provided by your administrator to sign in.
                            </p>

                            <a href="{{ url('/login') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                Sign In to Admin Panel &rarr;
                            </a>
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


<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to {{ config('app.name', 'Newbie Service') }}</title>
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
                                Fresh Dairy, Water &amp; Daily Essentials
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">
                                Welcome, {{ $user->name }}!
                            </h2>

                            @if($isRetailer)
                                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
                                    Thank you for registering as a Retailer Partner with <strong>{{ config('app.name', 'Newbie Service') }}</strong>.
                                </p>
                                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                                    Complete your KYC verification in the Retailer Portal to unlock wholesale bulk pricing and start placing bulk orders.
                                </p>
                                <a href="{{ url('/retailer/kyc') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                    Complete KYC Verification &rarr;
                                </a>
                            @else
                                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
                                    Thank you for joining <strong>{{ config('app.name', 'Newbie Service') }}</strong>! Your account is ready.
                                </p>
                                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                                    Explore farm-fresh milk, curd, paneer, mineral water, and beverages—and earn loyalty points on your orders.
                                </p>
                                <a href="{{ url('/catalog') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                    Start Shopping &rarr;
                                </a>
                            @endif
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


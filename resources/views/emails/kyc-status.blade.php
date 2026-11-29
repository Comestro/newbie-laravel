<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>KYC Status Update - {{ config('app.name', 'Newbie Service') }}</title>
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
                                Retailer KYC Verification Update
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">
                                Hello {{ $user->name }},
                            </h2>

                            @if($isApproved)
                                <div style="display:inline-block;background-color:#ecfdf5;color:#047857;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #a7f3d0;margin-bottom:16px;">
                                    KYC Approved
                                </div>
                                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
                                    Great news! Your KYC verification
                                    @if($shopName)
                                        for <strong>{{ $shopName }}</strong>
                                    @endif
                                    has been approved by our team.
                                </p>
                                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                                    Your Retailer Partner account is now active—you can browse wholesale pricing and place bulk orders right away.
                                </p>
                                <a href="{{ url('/retailer/dashboard') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                    Go to Retailer Dashboard &rarr;
                                </a>
                            @else
                                <div style="display:inline-block;background-color:#fef2f2;color:#b91c1c;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #fecaca;margin-bottom:16px;">
                                    KYC Rejected
                                </div>
                                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
                                    Unfortunately, your KYC application
                                    @if($shopName)
                                        for <strong>{{ $shopName }}</strong>
                                    @endif
                                    could not be approved at this time.
                                </p>
                                @if($rejectionReason)
                                    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:12px;margin-bottom:20px;">
                                        <tr>
                                            <td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#991b1b;">
                                                <strong>Reason:</strong> {{ $rejectionReason }}
                                            </td>
                                        </tr>
                                    </table>
                                @endif
                                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                                    Please update your details or upload clearer documents and resubmit your KYC application.
                                </p>
                                <a href="{{ url('/retailer/kyc') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                    Update &amp; Resubmit KYC &rarr;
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


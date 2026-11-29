<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New KYC Submission - {{ config('app.name', 'Newbie Service') }}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
                    <tr>
                        <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 32px;text-align:left;">
                            <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:-0.3px;">
                                {{ config('app.name', 'Newbie Service') }} &bull; Admin Alert
                            </h1>
                            <p style="margin:6px 0 0;color:#ede9fe;font-size:13px;">
                                New Retailer KYC Verification Request
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">
                                New KYC Application Submitted
                            </h2>
                            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                                <strong>{{ $applicant->name }}</strong> has submitted KYC documents for verification. Please review the details below:
                            </p>

                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:24px;">
                                <tr>
                                    <td style="padding:16px 20px;font-size:13px;line-height:1.7;color:#334155;">
                                        <div><strong>Applicant:</strong> {{ $applicant->name }} ({{ $applicant->email }})</div>
                                        @if($applicant->phone)
                                            <div><strong>Phone:</strong> {{ $applicant->phone }}</div>
                                        @endif
                                        <div><strong>Shop Name:</strong> {{ $profile->shop_name }}</div>
                                        <div><strong>Shop Address:</strong> {{ $profile->shop_address }}</div>
                                        @if($profile->gst_number)
                                            <div><strong>GSTIN:</strong> {{ $profile->gst_number }}</div>
                                        @endif
                                        @if($profile->aadhaar_card)
                                            <div><strong>Aadhaar:</strong> XXXX-XXXX-{{ substr($profile->aadhaar_card, -4) }}</div>
                                        @endif
                                    </td>
                                </tr>
                            </table>

                            <a href="{{ url('/admin/review-retailer') }}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                                Review KYC Application &rarr;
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


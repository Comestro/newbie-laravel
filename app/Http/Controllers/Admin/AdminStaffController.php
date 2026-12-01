<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Mail\StaffWelcomeMail;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminStaffController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $staffMembers = User::query()
            ->where('role', UserRole::STAFF)
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%");
                });
            })
            ->latest()
            ->get(['id', 'name', 'email', 'phone', 'is_active', 'staff_permissions', 'last_login_at', 'created_at']);

        return Inertia::render('Admin/Staff/Index', [
            'staffMembers' => $staffMembers,
            'availableModules' => User::ADMIN_MODULES,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Staff/Form', [
            'availableModules' => User::ADMIN_MODULES,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateStaff($request);

        $permissions = array_values(array_unique($validated['staff_permissions']));

        $staff = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'password' => $validated['password'],
            'role' => UserRole::STAFF,
            'staff_permissions' => $permissions,
            'is_active' => $validated['is_active'] ?? true,
            'email_verified_at' => now(),
        ]);

        $moduleLabels = collect($permissions)
            ->map(fn (string $key) => User::ADMIN_MODULES[$key]['label'] ?? $key)
            ->values()
            ->all();

        Mail::to($staff->email)->queue(new StaffWelcomeMail($staff, $moduleLabels));

        return redirect()->route('admin.staff.index')->with('success', 'Staff member created successfully.');
    }

    public function edit(User $staff): Response
    {
        abort_unless($staff->isStaff(), 404);

        return Inertia::render('Admin/Staff/Form', [
            'staff' => $staff->only(['id', 'name', 'email', 'phone', 'is_active', 'staff_permissions']),
            'availableModules' => User::ADMIN_MODULES,
        ]);
    }

    public function update(Request $request, User $staff): RedirectResponse
    {
        abort_unless($staff->isStaff(), 404);

        $validated = $this->validateStaff($request, $staff);

        $updateData = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'staff_permissions' => array_values(array_unique($validated['staff_permissions'])),
            'is_active' => $validated['is_active'] ?? $staff->is_active,
        ];

        if (!empty($validated['password'])) {
            $updateData['password'] = $validated['password'];
        }

        $staff->update($updateData);

        return redirect()->route('admin.staff.index')->with('success', 'Staff permissions updated successfully.');
    }

    private function validateStaff(Request $request, ?User $staff = null): array
    {
        $moduleKeys = array_keys(User::ADMIN_MODULES);
        $emailRule = $staff
            ? Rule::unique('users', 'email')->ignore($staff->id)
            : 'unique:users,email';

        return $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/^[\pL\s\.\'\-]+$/u'],
            'email' => ['required', 'string', 'email', 'max:255', $emailRule],
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'password' => [$staff ? 'nullable' : 'required', 'string', 'min:8', 'confirmed'],
            'staff_permissions' => ['required', 'array', 'min:1'],
            'staff_permissions.*' => ['string', Rule::in($moduleKeys)],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }

    public function toggleActive(User $staff): RedirectResponse
    {
        abort_unless($staff->isStaff(), 404);

        $staff->update(['is_active' => !$staff->is_active]);

        return back()->with('success', $staff->is_active ? 'Staff member activated.' : 'Staff member deactivated.');
    }

    public function destroy(User $staff): RedirectResponse
    {
        abort_unless($staff->isStaff(), 404);

        $staff->delete();

        return redirect()->route('admin.staff.index')->with('success', 'Staff member removed.');
    }
}


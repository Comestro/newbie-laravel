<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

class NotificationController extends Controller
{
    /**
     * Build the shared notification payload for a user.
     *
     * @return array{unread_count: int, items: Collection<int, array<string, mixed>>}|null
     */
    public static function payloadFor(?User $user): ?array
    {
        if (! $user || ! Schema::hasTable('notifications')) {
            return null;
        }

        return [
            'unread_count' => $user->unreadNotifications()->count(),
            'items' => $user->notifications()->latest()->take(15)->get()->map(fn ($n) => [
                'id' => $n->id,
                'data' => $n->data,
                'read_at' => $n->read_at,
                'created_at' => $n->created_at?->diffForHumans(),
            ]),
        ];
    }

    /**
     * Return the authenticated user's latest notifications for polling.
     */
    public function index(): JsonResponse
    {
        return response()->json(
            static::payloadFor(Auth::user()) ?? ['unread_count' => 0, 'items' => []]
        );
    }

    public function markAsRead(string $id): RedirectResponse
    {
        $notification = Auth::user()->notifications()->where('id', $id)->first();
        $notification?->markAsRead();

        return back();
    }

    public function markAllAsRead(): RedirectResponse
    {
        Auth::user()->unreadNotifications->markAsRead();

        return back();
    }
}

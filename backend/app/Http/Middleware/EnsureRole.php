<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Usage dans les routes : ->middleware('role:partner') ou 'role:structure_manager,admin'
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $allowed = array_map(fn (string $r) => UserRole::from($r), $roles);

        abort_unless($user && $user->is_active && $user->hasRole(...$allowed), 403, 'Accès non autorisé pour ce rôle.');

        return $next($request);
    }
}

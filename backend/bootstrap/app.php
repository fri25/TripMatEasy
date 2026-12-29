<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);
        $middleware->alias(['role' => \App\Http\Middleware\EnsureRole::class]);
        // Numéros saisis mis au format +22901XXXXXXXX avant validation (anciens numéros à 8 chiffres)
        $middleware->api(append: [\App\Http\Middleware\NormalizePhoneNumbers::class]);
        // Derrière Traefik (HTTPS terminé par le proxy) : schéma et hôte d'origine pris en compte,
        // sinon les liens signés (https://…) seraient refusés. L'API n'est joignable que par Traefik.
        $middleware->trustProxies(at: '*');
        // Le webhook de l'agrégateur est authentifié par signature, pas par session
        // Liens partenaires : authentifiés par la signature de l'URL (navigateur WhatsApp sans cookie)
        $middleware->validateCsrfTokens(except: ['api/webhooks/*', 'p/*']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();

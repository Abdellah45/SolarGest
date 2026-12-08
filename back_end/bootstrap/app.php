<?php

use App\Http\Middleware\CheckRole;
use App\Http\Middleware\EnsurePasswordChanged;
use App\Http\Middleware\VerifyApiKey;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => CheckRole::class,
            'mdp.change' => EnsurePasswordChanged::class,
            'api.key' => VerifyApiKey::class,
        ]);

        // Role and password checks must run BEFORE route-model binding, so that a forbidden user
        // gets 403 (not 404 because the bound id does not exist). Keep this order: mdp.change first, then role.
        $middleware->prependToPriorityList(SubstituteBindings::class, EnsurePasswordChanged::class);
        $middleware->prependToPriorityList(SubstituteBindings::class, CheckRole::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // 422: contract shape with code VALIDATION and "erreurs"
        $exceptions->render(function (ValidationException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Les données fournies sont invalides.',
                    'code' => 'VALIDATION',
                    'erreurs' => $e->errors(),
                ], 422);
            }
        });

        // 401: missing/invalid Bearer token
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Authentification requise.',
                    'code' => 'NON_AUTHENTIFIE',
                ], 401);
            }
        });

        // 404: unknown route OR model not found (Laravel converts ModelNotFoundException to NotFoundHttpException)
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Ressource introuvable.',
                    'code' => 'RESSOURCE_INTROUVABLE',
                ], 404);
            }
        });
    })->create();

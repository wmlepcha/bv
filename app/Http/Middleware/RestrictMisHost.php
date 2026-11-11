<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RestrictMisHost
{
    /**
     * On the MIS host only the MIS pages and sign-in routes exist.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->getHost() === config('mis.domain')) {
            $name = (string) $request->route()?->getName();

            abort_unless(
                str_starts_with($name, 'mis.') || in_array($name, config('mis.shared_route_names'), true),
                404,
            );
        }

        return $next($request);
    }
}

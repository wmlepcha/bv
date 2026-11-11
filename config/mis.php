<?php

return [

    /*
    |--------------------------------------------------------------------------
    | MIS host
    |--------------------------------------------------------------------------
    |
    | The project manager dashboard is served from this host by the same
    | application and database as the main site. Only the MIS routes and the
    | sign-in routes below answer on it; everything else is a 404.
    |
    */

    'domain' => env('MIS_DOMAIN', 'mis.bilingualvitae.com'),

    /*
    |--------------------------------------------------------------------------
    | Auth routes allowed on the MIS host
    |--------------------------------------------------------------------------
    */

    'shared_route_names' => [
        'login.store',
        'logout',
        'password.request',
        'password.email',
        'password.reset',
        'password.update',
        'two-factor.login',
        'two-factor.login.store',
    ],

];

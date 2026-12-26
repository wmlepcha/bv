<?php

namespace App\Support;

/**
 * Candidate ID region codes across Indian states and international countries.
 */
class RegistrationRegions
{
    public static function codeForName(?string $name): ?string
    {
        return IndianStates::codeForName($name) ?? InternationalCountries::codeForName($name);
    }

    public static function isValidName(?string $name): bool
    {
        return self::codeForName($name) !== null;
    }

    public static function nameForCode(?string $code): ?string
    {
        if ($code === null) {
            return null;
        }

        $countries = array_column(InternationalCountries::all(), 'name', 'code');

        return IndianStates::codeToNameMap()[$code] ?? $countries[$code] ?? null;
    }
}

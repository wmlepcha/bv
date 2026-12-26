<?php

namespace App\Support;

class InternationalCountries
{
    /**
     * @return list<array{name: string, code: string}>
     */
    public static function all(): array
    {
        /** @var list<array{name: string, code: string}> $countries */
        $countries = config('international_countries', []);

        return $countries;
    }

    /**
     * @return list<string>
     */
    public static function names(): array
    {
        return array_column(self::all(), 'name');
    }

    /**
     * @return list<string>
     */
    public static function codes(): array
    {
        return array_column(self::all(), 'code');
    }

    public static function codeForName(?string $name): ?string
    {
        $normalized = mb_strtolower(trim((string) $name));

        foreach (self::all() as $country) {
            if ($normalized !== '' && mb_strtolower($country['name']) === $normalized) {
                return $country['code'];
            }
        }

        return null;
    }
}

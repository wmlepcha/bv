<?php

namespace App\Enums;

enum SpecialId: string
{
    case Coi = 'COI';
    case Rc = 'RC';
    case Vc = 'VC';
    case Pp = 'PP';
    case Po = 'PO';
    case Cz = 'CZ';
    case C12 = 'C12';
    case Nic = 'NIC';
    case Oth = 'OTH';

    public function label(): string
    {
        return match ($this) {
            self::Coi => 'Certificate of Identity',
            self::Rc => 'Resident certificate',
            self::Vc => 'Voter card',
            self::Pp => 'Passport',
            self::Po => 'Pass-out certificate',
            self::Cz => 'Citizenship ID',
            self::C12 => 'Class 12 certificate',
            self::Nic => 'National identity card',
            self::Oth => 'Others',
        };
    }

    /**
     * Documents offered to Indian students.
     *
     * @return list<self>
     */
    public static function forIndian(): array
    {
        return [self::Coi, self::Rc, self::Vc, self::Oth];
    }

    /**
     * Documents offered to international students.
     *
     * @return list<self>
     */
    public static function forInternational(): array
    {
        return [self::Pp, self::Po, self::Cz, self::C12, self::Nic, self::Oth];
    }

    /**
     * @param  list<self>  $cases
     * @return list<array{value: string, label: string}>
     */
    public static function choices(array $cases): array
    {
        return array_map(fn (self $id): array => ['value' => $id->value, 'label' => $id->label()], $cases);
    }

    /**
     * @return array<string, string>
     */
    public static function options(): array
    {
        $options = [];

        foreach (self::cases() as $case) {
            $options[$case->value] = $case->label();
        }

        return $options;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}

<?php

namespace Tests\Unit;

use App\Services\WhatsAppNotificationService;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class WhatsAppNumberTest extends TestCase
{
    /**
     * @return array<string, array{string, string|null}>
     */
    public static function numbers(): array
    {
        return [
            'bare indian mobile' => ['9832581198', '+919832581198'],
            'indian with +91' => ['+91 98325 81198', '+919832581198'],
            'indian with 91 and no plus' => ['919832581198', '+919832581198'],
            'indian with leading zero' => ['09832581198', '+919832581198'],
            'twilio prefix' => ['whatsapp:+919832581198', '+919832581198'],
            'nepal' => ['+977 981-2345678', '+9779812345678'],
            'bhutan' => ['+975 17123456', '+97517123456'],
            'double zero prefix' => ['00977 9812345678', '+9779812345678'],
            'invalid indian mobile with +91' => ['+91 5123456789', null],
            'too short' => ['+9771234', null],
            'bare foreign digits are not guessed' => ['9779812345678', null],
            'empty' => ['', null],
        ];
    }

    #[DataProvider('numbers')]
    public function test_numbers_are_normalised_for_whatsapp(string $input, ?string $expected): void
    {
        $this->assertSame($expected, (new WhatsAppNotificationService)->normalizeToE164($input));
    }
}

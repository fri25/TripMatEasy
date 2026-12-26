<?php

namespace Tests\Unit;

use App\Support\Phone;
use PHPUnit\Framework\TestCase;

class PhoneTest extends TestCase
{
    public function test_old_eight_digit_numbers_get_the_01_prefix(): void
    {
        foreach (['+22997000000', '22997000000', '0022997000000', '97 00 00 00', '97.00.00.00', '+229 97-00-00-00'] as $typed) {
            $this->assertSame('+2290197000000', Phone::normalize($typed), $typed);
        }
    }

    public function test_ten_digit_numbers_are_kept(): void
    {
        foreach (['+2290197000000', '2290197000000', '0197000000', '+229 01 97 00 00 00'] as $typed) {
            $this->assertSame('+2290197000000', Phone::normalize($typed), $typed);
        }
    }

    public function test_anything_else_is_left_for_validation_to_reject(): void
    {
        foreach (['971122', '+33612345678', '+229', '+229979797979'] as $typed) {
            $this->assertSame($typed, Phone::normalize($typed));
            $this->assertFalse(Phone::isValid($typed));
        }
        $this->assertNull(Phone::normalize(null));
    }
}

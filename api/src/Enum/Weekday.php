<?php

namespace App\Enum;

enum Weekday: string
{
    case Mon = 'mon';
    case Tue = 'tue';
    case Wed = 'wed';
    case Thu = 'thu';
    case Fri = 'fri';
    case Sat = 'sat';
    case Sun = 'sun';

    public static function of(\DateTimeInterface $date): self
    {
        return self::cases()[(int) $date->format('N') - 1];
    }

    /** Monday is 0. */
    public function index(): int
    {
        return (int) array_search($this, self::cases(), true);
    }
}

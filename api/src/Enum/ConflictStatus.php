<?php

namespace App\Enum;

enum ConflictStatus: string
{
    /** Fully inside power-on time. */
    case Ok = 'ok';
    /** Some of it falls in an outage. */
    case Partial = 'partial';
    /** All of it falls in an outage. */
    case Outage = 'outage';
}

<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * The tests' date, the front-end tests' too (frontend/src/test/fixedDate.js): in the
     * First Semester 2026–2027, the factories' and the seed data's, so it is never a past
     * semester. A test of another date travels to it.
     */
    private const NOW = '2026-11-11T04:00:00Z';

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(self::NOW);
    }
}

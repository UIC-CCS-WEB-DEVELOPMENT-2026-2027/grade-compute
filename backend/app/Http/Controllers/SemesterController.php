<?php

namespace App\Http\Controllers;

use App\Support\Semesters;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/semesters/current (spec/api.md §5.1).
 */
class SemesterController extends Controller
{
    /**
     * The semester and academic year it is now in Manila: `{ semester: "first",
     * academicYear: "2026-2027" }`, the values the enrolments list filters on.
     */
    public function current(): JsonResponse
    {
        return response()->json(['data' => Semesters::current()]);
    }
}

<?php

namespace App\Http\Resources;

use App\Support\UserAgent;
use App\Support\UserSessions;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

/**
 * One sign-in session in the Settings list (spec/api.md §5.2): its public id (a
 * hash, never the real one), the browser and device, when it was last active,
 * and whether it is the one making this request.
 *
 * The resource is a row of the `sessions` table: `id`, `user_agent`, `last_activity`.
 */
class SessionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => UserSessions::publicId($this->resource->id),
            ...UserAgent::describe($this->resource->user_agent),
            'lastActiveAt' => Carbon::createFromTimestamp($this->resource->last_activity)->toJSON(),
            'current' => $request->hasSession() && $request->session()->getId() === $this->resource->id,
        ];
    }
}

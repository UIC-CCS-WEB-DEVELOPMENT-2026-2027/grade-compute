// The Profile section of Settings: read-only details of the per-browser
// account (docs/AUDIT.md B4).
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

// Each role's name on its badge.
const ROLE_NAMES = {
    student: "Student",
    professor: "Professor",
    parent: "Parent",
};

// profile: the signed-in user's profile (useGlobalSettings). initials: shown without a photo.
// role: the signed-in user's role; only a student has a student ID, program and year
// level (spec/roles, T-JM-62).
export function ProfileSection({ profile, initials, role = "student" }) {
    const summary =
        role === "student"
            ? [
                  ["Student ID", profile.studentId],
                  ["Program", profile.program],
                  ["Year level", profile.yearLevel],
              ]
            : [];

    return (
        <div className="@container flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-4">
                <Avatar className="size-16">
                    {profile.profilePicture && (
                        <AvatarImage src={profile.profilePicture} alt="Profile" />
                    )}
                    <AvatarFallback className="bg-secondary type-card-title text-primary">
                        {initials}
                    </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="m-0 type-card-title text-foreground">{profile.fullName}</h3>
                        <Badge variant="secondary">{ROLE_NAMES[role]}</Badge>
                    </div>
                    {/* A new account has no username until it's set in Account. */}
                    {profile.username && (
                        <p className="m-0 type-small text-muted-foreground">@{profile.username}</p>
                    )}
                </div>
            </div>

            <dl className="m-0 grid gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
                {[...summary, ["Short bio", profile.bio]].map(([label, value]) => (
                    <div
                        key={label}
                        className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted px-4 py-3 last:col-span-full"
                    >
                        <dt className="type-small text-muted-foreground">{label}</dt>
                        <dd className="m-0 min-h-5 type-small font-semibold text-foreground wrap-anywhere">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

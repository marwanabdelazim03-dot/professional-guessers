import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { PageHeader } from "@/components/PageHeader";
import { listApplications } from "@/lib/applications";
import { listDomains } from "@/lib/domains";
import { listCompetitionViews } from "@/lib/competitions";
import { getTeamProfile } from "@/lib/site";
import { isAdmin } from "@/lib/admin";
import { getAllTimeline, listMemberCards } from "@/lib/members";
import { getSiteSettings } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin console",
  description:
    "Professional Guessers management: members, domains, competitions, applications and site content.",
};

export default async function AdminPage() {
  // Authorise BEFORE reading anything: unauthenticated visitors must not
  // receive members, applications or settings in the page payload.
  const authed = await isAdmin();
  const [members, domains, competitions, settings, timeline, apps, team] = authed
    ? await Promise.all([
        listMemberCards({ includeHidden: true }),
        listDomains(),
        listCompetitionViews(),
        getSiteSettings(),
        getAllTimeline(),
        listApplications().then((r) => r.rows),
        getTeamProfile(),
      ])
    : await Promise.all([
        Promise.resolve([]),
        Promise.resolve([]),
        Promise.resolve([]),
        getSiteSettings(),
        Promise.resolve([]),
        Promise.resolve([]),
        getTeamProfile(),
      ]);

  return (
    <>
      <PageHeader
        code="10"
        label="Control room"
        title={<>Management console.</>}
        description="Members, technical domains, identification, competitions and recruitment applications. Every change is written to the database and reflected on the public site."
        meta={[
          authed ? "ACCESS: ADMIN SESSION" : "ACCESS: SIGN-IN REQUIRED",
          `${members.length} MEMBERS`,
          `${apps.length} APPLICATIONS`,
        ]}
      />
      <div className="mx-auto max-w-[1360px] px-5 py-10 sm:px-8">
        <AdminDashboard
          initialMembers={members}
          initialDomains={domains}
          initialApplications={apps}
          initialCompetitions={competitions}
          initialSettings={settings}
          initialTimeline={timeline}
          initialTeam={team}
          initiallyAuthed={authed}
        />
      </div>
    </>
  );
}

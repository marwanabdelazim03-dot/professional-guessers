import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { PageHeader } from "@/components/PageHeader";
import { adminSecurityDescriptor } from "@/lib/admin";
import { ensureSeeded } from "@/db/seed";
import { db } from "@/db";
import { applications } from "@/db/schema";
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
  await ensureSeeded();
  const [members, domains, competitions, settings, timeline, apps, team, authed] =
    await Promise.all([
      listMemberCards({ includeHidden: true }),
      listDomains(),
      listCompetitionViews(),
      getSiteSettings(),
      getAllTimeline(),
      db.select().from(applications),
      getTeamProfile(),
      isAdmin(),
    ]);

  return (
    <>
      <PageHeader
        code="10"
        label="Control room"
        title={<>Management console.</>}
        description="Members, technical domains, identification, competitions and recruitment applications. Every change is written to the database and reflected on the public site."
        meta={[
          process.env.PG_ADMIN_PASSCODE ? "ACCESS: PROTECTED" : "ACCESS: DEVELOPMENT",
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
          passcodeSet={Boolean(process.env.PG_ADMIN_PASSCODE)}
          security={adminSecurityDescriptor()}
        />
      </div>
    </>
  );
}

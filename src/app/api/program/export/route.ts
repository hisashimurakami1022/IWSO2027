import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireChair } from "@/lib/session";
import { PROGRAM_SESSION_TYPE_LABELS } from "@/lib/labels";
import { getConferenceSettings } from "@/lib/settings";
import { computeTalkSlots, type TalkSlot } from "@/lib/program-schedule";
import { toCsv } from "@/lib/csv";
import { formatAffiliationList, resolveAuthorAffiliations } from "@/lib/authors";

function formatTalkTime(slot: TalkSlot | undefined) {
  if (!slot) return "";
  return `${format(slot.start, "HH:mm")}-${format(slot.end, "HH:mm")}`;
}

export async function GET() {
  await requireChair();

  const [sessions, settings] = await Promise.all([
    prisma.programSession.findMany({
      include: {
        submissions: {
          include: {
            submission: {
              include: {
                authors: { orderBy: { order: "asc" } },
                materialSystem: true,
                primaryTopic: true,
                secondaryTopic: true,
              },
            },
          },
          orderBy: { orderIndex: "asc" },
        },
      },
      orderBy: { startTime: "asc" },
    }),
    getConferenceSettings(),
  ]);

  const rows: string[][] = [
    [
      "Session",
      "Type",
      "Room",
      "Submission ID",
      "Submission Title",
      "Material System",
      "Primary Research Topic",
      "Secondary Research Topic",
      "Talk Time",
      "Authors",
      "Affiliations",
    ],
  ];

  for (const session of sessions) {
    const slots =
      session.type === "ORAL_SESSION"
        ? computeTalkSlots(
            session.startTime,
            session.submissions.map((ps) => ps.submission),
            settings
          )
        : null;

    if (session.submissions.length === 0) {
      rows.push([
        session.title,
        PROGRAM_SESSION_TYPE_LABELS[session.type],
        session.room ?? "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
      continue;
    }
    for (const ps of session.submissions) {
      rows.push([
        session.title,
        PROGRAM_SESSION_TYPE_LABELS[session.type],
        session.room ?? "",
        ps.submission.submissionCode ?? "",
        ps.submission.title,
        ps.submission.materialSystem?.name ?? "",
        ps.submission.primaryTopic?.name ?? "",
        ps.submission.secondaryTopic?.name ?? "",
        formatTalkTime(slots?.get(ps.submissionId)),
        ps.submission.authors
          .map((a) =>
            resolveAuthorAffiliations(a.affiliationIndexes, ps.submission.affiliations).length > 0
              ? `${a.name} (${a.affiliationIndexes.join(",")})`
              : a.name
          )
          .join("; "),
        formatAffiliationList(ps.submission.affiliations),
      ]);
    }
  }

  const csv = toCsv(rows);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="program.csv"',
    },
  });
}

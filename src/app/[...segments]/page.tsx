import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CrmModule } from "@/components/sites/accordee/CrmModule";
import { Communications } from "@/components/sites/accordee/Communications";
import { DocumentLibrary } from "@/components/sites/accordee/DocumentLibrary";
import { DashboardWorkspace } from "@/components/sites/accordee/DashboardWorkspace";
import { CustomerCollection } from "@/components/sites/accordee/CustomerCollection";
import { Helpdesk } from "@/components/sites/accordee/Helpdesk";
import { Notes } from "@/components/sites/accordee/Notes";
import { FinanceWorkspace } from "@/components/sites/accordee/FinanceWorkspace";
import { Whiteboards } from "@/components/sites/accordee/Whiteboards";
import { WorkflowEditor } from "@/components/sites/accordee/WorkflowEditor";
import { Meetings } from "@/components/sites/accordee/Meetings";
import { TasksInbox } from "@/components/sites/accordee/TasksInbox";
import { describeRoute, loadWorkspace, loadDashboard } from "@/lib/accordee";

type PageProps = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { segments } = await params;
  const route = describeRoute("/" + segments.join("/"));
  return { title: route?.title ?? "Page not found" };
}

export default async function WorkspacePage({ params, searchParams }: PageProps) {
  const [{ segments }, raw] = await Promise.all([params, searchParams]);
  const path = "/" + segments.join("/");
  const query = Object.fromEntries(Object.entries(raw).flatMap(([key, value]) =>
    value === undefined ? [] : [[key, Array.isArray(value) ? value[0] ?? "" : value]]
  ));
  const data = await loadWorkspace(path, query);
  if (!data) notFound();
  let body;
  switch (segments[0]) {
    case "home": body = <DashboardWorkspace library={await loadDashboard()} original={data.original} route={data.route} />; break;
    case "customers":
      if (!segments[1]) body = <CustomerCollection original={data.original} query={query} />;
      break;
    case "helpdesk": body = <Helpdesk id={segments[1]} original={data.original} route={data.route} rows={data.rows} query={query} />; break;
    case "notes": body = <Notes original={data.original} route={data.route} rows={data.rows} query={query} />; break;
    case "invoices":
    case "balances":
    case "transactions": body = <FinanceWorkspace page={segments[0]} original={data.original} rows={data.rows} query={query} />; break;
    case "emails":
    case "messages": body = <Communications page={segments[0]} />; break;
    case "documents": body = <DocumentLibrary original={data.original} rows={data.rows} />; break;
    case "whiteboards": body = <Whiteboards id={segments[1]} />; break;
    case "workflows":
      if (segments[1]) body = <WorkflowEditor id={segments[1]} original={data.original} />;
      break;
    case "meetings": body = <Meetings initialMeeting={query.meeting} />; break;
    case "tasks":
    case "inbox": body = <TasksInbox page={segments[0]} />; break;
  }
  return <CrmModule key={path + "?" + new URLSearchParams(query).toString()} {...data}>{body}</CrmModule>;
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SalesProposal } from "@/components/sites/accordee/SalesProposal";
import tokens from "@/components/sites/accordee/sales-tokens.json";

const quotes = new Map(
  Object.entries(tokens).map(([id, token]) => [token, id]),
);
type ProposalProps = { params: Promise<{ token: string }> };

export async function generateMetadata({
  params,
}: ProposalProps): Promise<Metadata> {
  const { token } = await params;
  return { title: quotes.get(token) || "Quote" };
}
export default async function ProposalPage({ params }: ProposalProps) {
  const { token } = await params;
  if (!quotes.has(token) && !/^local-qt-\d+(?:-v\d+)?$/.test(token)) notFound();
  return <SalesProposal token={token} />;
}

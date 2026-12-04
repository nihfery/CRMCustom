export const assetRoot = "/sites/accordee";

export type Agent = {
  id: string;
  name: string;
  color: string;
  role?: string;
  model?: string;
  skills?: string[];
  context?: string[];
  tone?: string;
  instructions?: string;
};

export type ChatRequest = {
  key: number;
  kind: "history" | "quick" | "new" | "rename" | "layout" | "favorite" | "ask";
  title?: string;
};

export const defaultAgents: Agent[] = [
  { id: "rune", name: "Rune", color: "rune", role: "CRM assistant", model: "Auto" },
  { id: "aether", name: "Aether", color: "aether", role: "Research & market intel", model: "Deep reasoning" },
  { id: "syntax", name: "Syntax", color: "syntax", role: "Data & reporting", model: "Balanced" },
  { id: "theo", name: "Theo", color: "theo", role: "Finance & billing", model: "Balanced" },
  { id: "clara", name: "Clara", color: "clara", role: "Customer success", model: "Fast" },
];

const petals: Record<string, string[]> = {
  rune: ["#F43F5E", "#F97316", "#FACC15", "#22C55E", "#06B6D4", "#3B82F6", "#8B5CF6", "#EC4899"],
  aether: ["#F472B6", "#E879F9", "#FB7185", "#F9A8D4", "#EC4899", "#F0ABFC", "#FDA4AF", "#DB2777"],
  syntax: ["#5EEAD4", "#A5F3FC", "#86EFAC", "#99F6E4", "#67E8F9", "#BBF7D0", "#5EEAD4", "#A5F3FC"],
  theo: ["#38BDF8", "#2DD4BF", "#60A5FA", "#5EEAD4", "#0EA5E9", "#22D3EE", "#3B82F6", "#34D399"],
  clara: ["#A78BFA", "#C084FC", "#8B5CF6", "#D8B4FE", "#A78BFA", "#C4B5FD", "#9333EA", "#DDD6FE"],
  amber: ["#F59E0B", "#FBBF24", "#F97316", "#FCD34D", "#FB923C", "#FDE68A", "#FB923C", "#FED7AA"],
  green: ["#16A34A", "#4ADE80", "#65A30D", "#86EFAC", "#22C55E", "#BEF264", "#15803D", "#DCFCE7"],
  slate: ["#475569", "#94A3B8", "#334155", "#CBD5E1", "#64748B", "#E2E8F0", "#1E293B", "#94A3B8"],
};

export function AgentMark({ agent = "rune", size = 16 }: { agent?: string | Agent; size?: number }) {
  const color = typeof agent === "string" ? agent : agent.color;
  const colors = petals[color.toLowerCase()] ?? (color.startsWith("#") ? Array<string>(8).fill(color) : petals.rune);
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" className="ac-agent-mark">
      {colors.map((fill, index) => (
        <ellipse key={index} cx="8" cy="3.6" rx="1.55" ry="2.6" fill={fill} transform={`rotate(${index * 45} 8 8)`} />
      ))}
      <circle cx="8" cy="8" r="1.7" fill={colors[0]} opacity=".55" />
    </svg>
  );
}

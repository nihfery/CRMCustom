export const demoModels = [
  ["Claude Opus", "Deep reasoning"],
  ["Claude Sonnet", "Fast and balanced"],
  ["GPT-6", "General purpose"],
  ["Gemini Ultra", "Long documents"],
  ["Llama 5", "Open weights"],
  ["Mistral Large", "Low latency"],
] as const;

export const chatSkills = [
  ["Summarise contract", "Key terms, renewal dates and risks"],
  ["Sales report", "Quarterly revenue and pipeline summary"],
  ["Draft email", "Write a follow-up in your tone"],
  ["Churn risk check", "Spot accounts that need attention"],
  ["Meeting prep", "Agenda and talking points for a call"],
  ["Revenue forecast", "Project ARR for the next quarters"],
  ["Enrich company data", "Fill in size, funding and founders"],
] as const;

export const chatPeople = [
  ["Jane Moore", "Workspace admin"],
  ["Veronica Han", "Sales lead"],
  ["John Harry", "Account manager"],
  ["Lily Sinh Katty", "Customer success"],
  ["James Karen Baker", "Finance"],
] as const;

export const agentRoles = [
  "CRM assistant",
  "Research & market intel",
  "Data & reporting",
  "Finance & billing",
  "Customer success",
];
export const customers = [
  ["Heritage Manufacturing", "Berlin, Germany"],
  ["Summit Software Systems", "San Francisco, United States"],
  ["Quantum Innovations", "Paris, France"],
  ["NexGen Solutions", "Tokyo, Japan"],
  ["Synergy Tech", "New York, USA"],
  ["Apex Dynamics", "Sydney, Australia"],
] as const;
export const contracts = [
  ["Scale plan subscription", "Global Dynamics Corp"],
  ["Scale plan subscription", "Heritage Manufacturing"],
  ["Starter plan subscription", "Summit Software Systems"],
  ["Growth plan subscription", "Quantum Innovations"],
  ["Premium support add-on", "Quantum Innovations"],
] as const;

export const starterPrompts = [
  [
    "Chase overdue invoices",
    "Which invoices are overdue, and who should I chase first? Draft a reminder for the top one.",
  ],
  [
    "Review upcoming renewals",
    "Which contracts are up for renewal soon, and which should I review first?",
  ],
  [
    "Prep my next meeting",
    "Help me prepare for my next meeting. Give me the context and a short agenda.",
  ],
  ["Draft a follow-up email", "Draft a follow-up email based on the latest customer conversation."],
  ["Recap this week", "Recap this week’s activity across the workspace."],
] as const;

export const homeExamples = [
  "Which customers have overdue invoices, and who should I chase first?",
  "Draft a follow-up email for my next renewal",
  "Summarise the latest conversations with our customers",
  "What does my pipeline look like this quarter?",
];

export const followupExamples = [
  "Turn this into a note on the customer",
  "Draft a follow-up email from this",
  "Go into more detail",
];

export const sampleMessages = [
  [
    "John Harry",
    "9:40 AM",
    "Agenda for tomorrow's contract extension meeting",
    "Here's the plan for tomorrow at 10:20 (Google Meet link in the invite):",
  ],
  [
    "John Harry",
    "8:12 AM",
    "Contract extension: two options for 2027",
    "Marta has gone through the terms and is happy with them. We'll come to tomorrow's call ready to agree on 14 seats and a signing date. See you at 10:20.",
  ],
  [
    "Veronica Han",
    "7:55 AM",
    "Renewal before November 1",
    "Our Scale plan ends on November 1 and I haven't seen the renewal paperwork yet. We'd like to renew, but we need INV-00112 sorted first.",
  ],
  [
    "Oliver Okafor",
    "7:30 AM",
    "SSO setup before the kickoff",
    "Good idea, Oliver. Have an Okta admin on the call and the list of people who need access. We'll do the rest together.",
  ],
  [
    "Priya Raman",
    "Yesterday",
    "Intro: Accordee for Northpeak Labs?",
    "Lucas Kim at Quantum suggested I reach out. We're a 60-person team at Northpeak Labs looking to replace our CRM in Q1.",
  ],
] as const;

type ReplyCard = "customers" | "report" | "poll" | "emails" | "contracts";
export type Reply = { text: string; tools: string[]; card?: ReplyCard };
export type ChatTurn = { question: string; reply: Reply };
export type Conversation = { title: string; turns: ChatTurn[]; favorite?: boolean };

const reportText =
  "The quarterly sales report for Acme Corp has been successfully generated and is available in PDF format.";
const contractText =
  "Scale plan subscription (CT-1001) with Global Dynamics Corp is active: 99 seats on the Scale plan, worth $47,520 a year, billed quarterly.";

export function demoReply(prompt: string, previous?: ChatTurn, title?: string): Reply {
  const query = prompt.toLowerCase();
  if (title?.startsWith("Ask about ")) {
    const app = title.slice(10);
    const text = query.includes("connect")
      ? `Open ${app} in App Library and use the Configuration tab to review its connection settings.`
      : query.includes("agents")
        ? `Agents with access to ${app} can use its available functions. Review them in the app’s Automation tab.`
        : `Open the Overview and Resources tabs for ${app} to explore the functions it adds to your workspace agents.`;
    return { text, tools: ["Looked up application details"] };
  }
  if (query.includes("feedback"))
    return {
      text: "Onboarding speed came up in 38% of comments, up from 22% in Q1.",
      tools: ["Looked up customer records", "Searched workspace records"],
    };
  if (query.includes("reminder") && query.includes("overdue"))
    return {
      text: "Created 8 reminder tasks, one per overdue invoice, owned by each account owner.",
      tools: ["SQL query executed", "Read recent conversations"],
    };
  if (/invoice|overdue|billing/.test(query))
    return {
      text: "There are 8 overdue invoices in the sample workspace. Start with the oldest unpaid balances, then contact the account owners to confirm the next payment date.",
      tools: ["SQL query executed", "Looked up customer records"],
    };
  if (/lead|campaign|pipeline/.test(query))
    return {
      text: "Top lead is Hyperion Labs: 4 visits to pricing and a demo request.",
      tools: ["Searched the pipeline", "Searched workspace records"],
    };
  if (/contract|renewal/.test(query))
    return {
      text: contractText,
      card: "contracts",
      tools: ["Searched contracts", "Generated the report"],
    };
  if (/email|mailbox/.test(query))
    return {
      text: "I found 27 threads. The most recent is “Agenda for tomorrow's contract extension meeting” from John Harry. Here are the five newest.",
      card: "emails",
      tools: ["Searched your mailbox"],
    };
  if (/message someone|team poll/.test(query))
    return { text: reportText, card: "poll", tools: ["Read recent conversations"] };
  if (/report|forecast|acme corp|the first one/.test(query))
    return { text: reportText, card: "report", tools: ["Generated the report"] };
  if (/customer|company|enrich/.test(query))
    return {
      text: "The sample workspace includes Heritage Manufacturing, Summit Software Systems, Quantum Innovations, NexGen Solutions, Synergy Tech and Apex Dynamics.",
      tools: ["Looked up customer records"],
    };
  if (/add note/.test(query)) return { text: reportText, tools: ["Searched workspace records"] };
  if (/go into more detail|turn this into tasks/.test(query) && previous)
    return { text: previous.reply.text, tools: previous.reply.tools };
  return {
    text: "I can help explore the sample workspace. Ask about customers, contracts, overdue invoices, recent emails or the quarterly sales report.",
    tools: ["Searched workspace records"],
  };
}

export function getHistoryConversation(title: string): Conversation {
  if (title.startsWith("Ask about ")) return { title, turns: [] };
  if (
    title === "Generate a quarterly sales report for Acme Corp" ||
    title === "Quarterly sales report"
  ) {
    return {
      title: "Quarterly sales report",
      turns: [
        {
          question: "Generate a quarterly sales report for Acme Corp.",
          reply: {
            text: 'I have identified 2 companies named "Acme." Which one do you prefer:',
            tools: ["Generated the report", "Looked up customer records", "Searched workspace records"],
            card: "customers",
          },
        },
        {
          question:
            "The first one. Can you whip up the quarterly sales report using the data we have for this company?",
          reply: { text: reportText, tools: ["Generated the report"], card: "report" },
        },
      ],
    };
  }
  return { title, turns: [{ question: title, reply: demoReply(title) }] };
}

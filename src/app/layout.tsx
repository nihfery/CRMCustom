import type { Metadata } from "next";
import { appDescription, appName, pageTitle } from "@/lib/branding";
import "./globals.css";
import "@/components/sites/accordee/accordee.css";

export const metadata: Metadata = {
  title: { default: pageTitle("Ask Rune"), template: pageTitle("%s") },
  applicationName: appName,
  description: appDescription,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

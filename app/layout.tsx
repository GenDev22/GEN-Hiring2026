import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { WorkspaceProvider } from "@/lib/workspace-context";

export const metadata: Metadata = {
  title: "ClassPing — one simple dashboard, parents stay on WhatsApp",
  description: "The calm, practical workspace for tuition and coaching institutes. Students, attendance, fees and parent updates in one place.",
  applicationName: "ClassPing",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <WorkspaceProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </WorkspaceProvider>
      </body>
    </html>
  );
}

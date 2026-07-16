import "./globals.css";
import type { Metadata } from "next";
import { AuthProvider } from "./auth-context";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { LayoutProvider } from "./context/LayoutContext";

export const metadata: Metadata = {
  title: "FilmAI Studio",
  description: "Enterprise Generative AI Video Production Studio",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=Space+Grotesk:wght@300..700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>
          <WorkspaceProvider>
            <LayoutProvider>
              {children}
            </LayoutProvider>
          </WorkspaceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}


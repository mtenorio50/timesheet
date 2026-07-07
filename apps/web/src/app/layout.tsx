import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Royal Glass Timesheet",
  description: "Internal timesheet for Royal Glass",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          margin: 0,
          background: "#f6f7f9",
          color: "#1a1d21",
        }}
      >
        {children}
      </body>
    </html>
  );
}

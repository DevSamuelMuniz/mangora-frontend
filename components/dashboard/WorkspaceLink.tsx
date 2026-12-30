"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { workspaceNavigationAllowed } from "@/lib/workspaces";

export default function WorkspaceLink({ onNavigate, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        if (workspaceNavigationAllowed()) {
          onNavigate?.(event);
        } else {
          event.preventDefault();
        }
      }}
    />
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface ProjectNavProps {
  projectId: string;
}

export function ProjectNav({ projectId }: ProjectNavProps) {
  const pathname = usePathname();

  const isStudio = pathname.startsWith("/studio");
  const isBreadboard = pathname.startsWith("/breadboard");

  return (
    <div className="flex items-center gap-1">
      <Link
        href={`/studio/${projectId}`}
        className={cn(
          "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
          isStudio
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Studio
      </Link>
      <Link
        href={`/breadboard/${projectId}`}
        className={cn(
          "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
          isBreadboard
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Breadboard
      </Link>
    </div>
  );
}

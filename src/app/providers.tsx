import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { queryClient } from "@/shared/api/query-client";
import { ConfirmModal } from "@/shared/ui/shared/ConfirmModal";
import { ToastContainer } from "@/shared/ui/shared/ToastContainer";
import { TooltipProvider } from "@/shared/ui/Tooltip";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        {children}
        <ToastContainer />
        <ConfirmModal />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

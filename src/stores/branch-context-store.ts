"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface BranchContextState {
  activeBranchId: string;
  setActiveBranchId: (branchId: string) => void;
  clearActiveBranch: () => void;
}

export const useBranchContextStore = create<BranchContextState>()(
  persist(
    (set) => ({
      activeBranchId: "",
      setActiveBranchId: (activeBranchId) => set({ activeBranchId }),
      clearActiveBranch: () => set({ activeBranchId: "" }),
    }),
    {
      name: "ops-branch-context",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

export const getActiveBranchId = () =>
  useBranchContextStore.getState().activeBranchId || undefined;

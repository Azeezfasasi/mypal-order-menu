"use client";

import { MapPinOff } from "lucide-react";

/** FE-63: shown instead of the page to a member who can't switch branches and has no branch yet */
export function NoBranchAssigned() {
  return (
    <div className="mx-auto mt-16 flex max-w-md flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 px-6 py-10 text-center">
      <MapPinOff className="h-9 w-9 text-amber-600" />
      <h1 className="mt-4 text-lg font-semibold text-gray-900">You haven&apos;t been assigned a branch</h1>
      <p className="mt-2 text-sm text-gray-600">
        Ask your business owner to assign you a branch in business admin (Settings &gt; Team Management).
        You&apos;ll see your branch&apos;s orders, reservations and menu once they do.
      </p>
    </div>
  );
}

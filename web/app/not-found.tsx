import Link from "next/link";
import { ArrowLeft, PackageX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center">
          <PackageX className="h-6 w-6 text-slate-600" />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Error 404
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Page Not Found</h2>
          <p className="text-sm text-slate-600">
            The requested ShipIntel workspace route could not be located.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Return to Overview
        </Link>
      </div>
    </div>
  );
}

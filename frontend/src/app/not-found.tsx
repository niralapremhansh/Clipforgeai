import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 max-w-md w-full space-y-4 shadow-2xl backdrop-blur-xl">
        <h2 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-indigo-500">
          404
        </h2>
        <h3 className="text-lg font-bold text-white">Page Not Found</h3>
        <p className="text-xs text-slate-400">
          The requested page or resource could not be found. Return to your dashboard or explore viral video creation.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:from-pink-500 hover:to-indigo-500 transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

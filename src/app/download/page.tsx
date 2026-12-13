export default function DownloadPage() {
  const apkUrl = "https://github.com/CoderXYZ101/SanoAI/releases/download/v1.0.0/SanoAI_mic_test-aligned-debugSigned.apk";
  const exeUrl = "https://github.com/CoderXYZ101/SanoAI/releases/download/v1.0.0/SanoAI-Setup.exe";

  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Download SanoAI</h1>
      <p className="mt-3 text-slate-600">
        Install SanoAI on Android or Windows to access your health timeline offline.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <a
          href={apkUrl}
          download
          className="flex flex-col items-center justify-center rounded-xl bg-teal-600 px-6 py-5 text-white shadow hover:bg-teal-700 transition"
        >
          <span className="text-lg font-semibold">Download for Android</span>
          <span className="mt-1 text-xs text-teal-100">.APK Installer</span>
        </a>

        <a
          href={exeUrl}
          download
          className="flex flex-col items-center justify-center rounded-xl bg-slate-900 px-6 py-5 text-white shadow hover:bg-slate-800 transition"
        >
          <span className="text-lg font-semibold">Download for Windows</span>
          <span className="mt-1 text-xs text-slate-300">.EXE Installer</span>
        </a>
      </div>
    </main>
  );
}

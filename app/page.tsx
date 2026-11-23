import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-bold">Swarlekha</h1>
      <p className="text-lg">Bolo, hisaab ho jayega.</p>
      <Link href="/login" className="rounded-lg bg-black px-5 py-3 text-white">
        Login
      </Link>
    </main>
  );
}
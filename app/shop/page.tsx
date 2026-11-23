import ShopClient from "@/components/ShopClient";

export default function ShopPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-8 px-5 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-bold">Swarlekha</h1>
        <p className="text-lg opacity-70">Bolo, hisaab ho jayega.</p>
      </header>

      <ShopClient />
    </main>
  );
}
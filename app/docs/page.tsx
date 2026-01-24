import { Navbar } from "@/components/navbar";

export default function DocsPage() {
  return (
    <main className="min-h-screen bg-background">
      <Navbar />
      <div className="flex flex-col items-center justify-center pt-40 px-6">
        <h1 className="text-2xl font-semibold text-foreground">Documentation</h1>
        <p className="mt-2 text-sm text-muted-foreground">Coming soon.</p>
      </div>
    </main>
  );
}

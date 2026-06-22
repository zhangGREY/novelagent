import ClientPage from "./_ClientPage"

export function generateStaticParams() {
  // Placeholder params for static export; real IDs are handled by SPA fallback at runtime
  return [{ id: "demo" }]
}

export default function Page() {
  return <ClientPage />
}

import ClientPage from "./_ClientPage"

export function generateStaticParams() {
  return [{ id: "demo" }]
}

export default function Page() {
  return <ClientPage />
}

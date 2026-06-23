import ClientPage from "./_ClientPage"

export function generateStaticParams() {
  return [{ id: "placeholder" }]
}

export default function Page() {
  return <ClientPage />
}

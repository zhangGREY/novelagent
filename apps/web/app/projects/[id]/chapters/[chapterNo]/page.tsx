import ClientPage from "./_ClientPage"

export function generateStaticParams() {
  return [{ id: "placeholder", chapterNo: "1" }]
}

export default function Page() {
  return <ClientPage />
}

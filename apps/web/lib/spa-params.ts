/**
 * In static-export (SPA) mode, Next.js pre-renders pages with placeholder params
 * (e.g. generateStaticParams returns [{id: "demo"}]). When the server serves this
 * pre-rendered HTML as SPA fallback for a real URL like /projects/REAL_ID/,
 * the client-side RSC payload contains the placeholder "demo" instead of "REAL_ID".
 *
 * useSearchParams / useParams would return the stale placeholder.
 * This hook reads params from the browser's actual URL pathname instead.
 */
'use client'

import { useParams } from 'next/navigation'
import { usePathname } from 'next/navigation'

/**
 * Get the project ID from the browser URL, falling back to useParams.
 * This is needed because SPA fallback serves pre-rendered HTML with "demo" as id,
 * but the real id is in the URL.
 */
export function useProjectId(): string {
  const params = useParams()
  const pathname = usePathname()

  // Try to extract from URL: /projects/REAL_ID/...
  const m = pathname.match(/^\/projects\/([^/]+)/)
  if (m) return m[1]

  // Fallback to useParams
  return String(params.id)
}

/**
 * Get project ID and chapter number from the browser URL.
 */
export function useChapterParams(): { id: string; chapterNo: string } {
  const params = useParams<{ id?: string; chapterNo?: string }>()
  const pathname = usePathname()

  const m = pathname.match(/^\/projects\/([^/]+)\/chapters\/(\d+)/)
  if (m) return { id: m[1], chapterNo: m[2] }

  return {
    id: String(params.id),
    chapterNo: String(params.chapterNo),
  }
}

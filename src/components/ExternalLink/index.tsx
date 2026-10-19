import { LINK_PREVIEW_MODE } from '@/constants'
import { formatDisplayUrl, truncateUrl, URL_DISPLAY_MAX_LENGTH } from '@/lib/url'
import { cn } from '@/lib/utils'
import { useLinkPreviewHover } from '@/providers/LinkPreviewHoverProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import WebPreview from '../WebPreview'

export default function ExternalLink({ url, className }: { url: string; className?: string }) {
  const { t } = useTranslation()
  const { linkPreviewMode } = useUserPreferences()
  const { isSmallScreen } = useScreenSize()
  const { startHover, updateCursorPosition, cancelHover, clickedUrls, toggleClickedUrl } =
    useLinkPreviewHover()
  const linkRef = useRef<HTMLAnchorElement>(null)
  const [expanded, setExpanded] = useState(false)
  const fullUrl = useMemo(() => formatDisplayUrl(url), [url])
  const isTruncated = fullUrl.length > URL_DISPLAY_MAX_LENGTH
  const displayUrl = useMemo(
    () => (expanded ? fullUrl : truncateUrl(url)),
    [expanded, fullUrl, url]
  )

  const isClickMode = linkPreviewMode === LINK_PREVIEW_MODE.ON_MOUSEOVER && isSmallScreen
  const isClicked = clickedUrls.has(url)

  // Mouse handlers (desktop hover mode)
  const handleMouseEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (linkPreviewMode === LINK_PREVIEW_MODE.ON_MOUSEOVER && !isSmallScreen && linkRef.current) {
      startHover(url, { x: e.clientX, y: e.clientY }, linkRef.current)
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (linkPreviewMode === LINK_PREVIEW_MODE.ON_MOUSEOVER && !isSmallScreen) {
      updateCursorPosition({ x: e.clientX, y: e.clientY })
    }
  }

  const handleMouseLeave = () => {
    if (linkPreviewMode === LINK_PREVIEW_MODE.ON_MOUSEOVER && !isSmallScreen) {
      cancelHover()
    }
  }

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation()

    // Mobile click mode
    if (isClickMode) {
      if (isClicked) {
        // Second click - allow navigation
        return
      } else {
        // First click - show preview, prevent navigation
        e.preventDefault()
        toggleClickedUrl(url)
      }
    }
  }

  return (
    <>
      <a
        ref={linkRef}
        className={cn('text-primary hover:underline', expanded && 'break-all', className)}
        href={url}
        target="_blank"
        title={url}
        aria-label={url}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        rel="noreferrer"
      >
        {displayUrl}
      </a>
      {isTruncated && (
        <button
          type="button"
          className="inline-flex items-center justify-center align-middle ml-0.5 size-6 rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={expanded}
          aria-label={expanded ? t('Hide full URL') : t('Show full URL')}
          title={expanded ? t('Hide full URL') : t('Show full URL')}
          onClick={(e) => {
            e.stopPropagation()
            setExpanded((v) => !v)
          }}
        >
          {expanded ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      )}
      {/* Inline preview on mobile click mode */}
      {isClickMode && isClicked && (
        <div className="mt-2">
          <WebPreview url={url} showFallback />
        </div>
      )}
    </>
  )
}

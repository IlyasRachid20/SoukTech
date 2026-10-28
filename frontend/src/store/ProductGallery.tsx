import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ActionIcon, Card, Group, Image, Modal, SimpleGrid, Text, UnstyledButton } from '@mantine/core'
import { IconChevronLeft, IconChevronRight, IconZoomIn } from '@tabler/icons-react'
import { t } from '../i18n'
import { ProductPicture } from './ProductBits'

interface Picture { id: number; url: string }

// A product's pictures: swipe on a phone (the browser's own scroll snapping, no library), arrows and the
// keyboard on a computer, thumbnails, a counter, and a tap to enlarge.
export function ProductGallery({ name, images, badge }: { name: string; images: Picture[]; badge?: ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  // While we scroll to a picture ourselves, the scroll events on the way must not move the selection
  const heading = useRef<number | null>(null)
  const count = images.length

  // Scrolling by hand (swipe, trackpad) moves the selection to the picture in view
  const onScroll = () => {
    const el = track.current
    if (!el || el.clientWidth === 0) return
    const seen = Math.round(el.scrollLeft / el.clientWidth)
    if (heading.current !== null) {
      if (seen !== heading.current) return
      heading.current = null
    }
    setIndex(seen)
  }

  const goTo = (target: number) => {
    const next = Math.min(Math.max(target, 0), count - 1)
    setIndex(next)
    const el = track.current
    if (!el || typeof el.scrollTo !== 'function') return
    heading.current = next
    el.scrollTo({ left: next * el.clientWidth })
  }
  // Should the scroll never reach its target (a resize in between), the selection is not stuck
  useEffect(() => {
    if (heading.current === null) return
    const timer = window.setTimeout(() => { heading.current = null }, 800)
    return () => window.clearTimeout(timer)
  }, [index])

  if (count === 0) {
    return (
      <Card withBorder radius="xl" p={0} pos="relative" style={{ overflow: 'hidden' }}>
        <ProductPicture url={null} alt={name} ratio={1} />
        {badge}
      </Card>
    )
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(index + 1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(index - 1) }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setZoomed(true) }
  }

  return (
    <>
      <Card withBorder radius="xl" p={0} pos="relative" style={{ overflow: 'hidden' }}>
        <div ref={track} className="gallery-track" onScroll={onScroll} onKeyDown={onKeyDown} tabIndex={0}
          role="region" aria-roledescription="carousel" aria-label={t.shop.product.gallery(name)}>
          {images.map((image, i) => (
            <div key={image.id} className="gallery-slide" role="group" aria-roledescription="slide"
              aria-label={t.shop.product.photoOf(i + 1, count)} onClick={() => setZoomed(true)}>
              <ProductPicture url={image.url} alt={i === 0 ? name : `${name}, ${t.shop.product.photoOf(i + 1, count)}`} ratio={1} fit="contain" />
            </div>
          ))}
        </div>
        {badge}
        {count > 1 && (
          <>
            <ActionIcon variant="white" radius="xl" size={40} visibleFrom="md" className="gallery-arrow" style={{ left: 12 }}
              disabled={index === 0} onClick={() => goTo(index - 1)} aria-label={t.shop.product.previousPhoto}>
              <IconChevronLeft size={22} />
            </ActionIcon>
            <ActionIcon variant="white" radius="xl" size={40} visibleFrom="md" className="gallery-arrow" style={{ right: 12 }}
              disabled={index === count - 1} onClick={() => goTo(index + 1)} aria-label={t.shop.product.nextPhoto}>
              <IconChevronRight size={22} />
            </ActionIcon>
          </>
        )}
        <Group gap={6} className="gallery-counter" wrap="nowrap">
          <IconZoomIn size={14} aria-hidden />
          {count > 1 && <Text size="xs" fw={600} aria-hidden>{index + 1} / {count}</Text>}
        </Group>
      </Card>

      {count > 1 && (
        <SimpleGrid cols={6} mt="sm" spacing="xs">
          {images.map((image, i) => (
            <UnstyledButton key={image.id} onClick={() => goTo(i)} aria-label={t.shop.product.showPicture(i + 1)}
              aria-pressed={i === index}
              style={{ borderRadius: 10, overflow: 'hidden', outline: i === index ? '2px solid var(--mantine-color-brand-6)' : '1px solid var(--mantine-color-gray-3)' }}>
              <Image src={image.url} alt="" h={64} fit="cover" />
            </UnstyledButton>
          ))}
        </SimpleGrid>
      )}

      <Modal opened={zoomed} onClose={() => setZoomed(false)} size="xl" centered title={name} radius="lg">
        <div style={{ position: 'relative' }}>
          <Image src={images[index].url} alt={name} fit="contain" mah="75vh" bg="white" />
          {count > 1 && (
            <>
              <ActionIcon variant="white" radius="xl" size={40} className="gallery-arrow" style={{ left: 8 }}
                disabled={index === 0} onClick={() => goTo(index - 1)} aria-label={t.shop.product.previousPhoto}>
                <IconChevronLeft size={22} />
              </ActionIcon>
              <ActionIcon variant="white" radius="xl" size={40} className="gallery-arrow" style={{ right: 8 }}
                disabled={index === count - 1} onClick={() => goTo(index + 1)} aria-label={t.shop.product.nextPhoto}>
                <IconChevronRight size={22} />
              </ActionIcon>
              <Text ta="center" size="sm" c="dimmed" mt="xs">{index + 1} / {count}</Text>
            </>
          )}
        </div>
      </Modal>
    </>
  )
}

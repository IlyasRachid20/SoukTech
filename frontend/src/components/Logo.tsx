import { Group, Stack, Text } from '@mantine/core'
import { SHOP } from '../shop'
import { LogoMark } from './LogoMark'

// The shop's logo: the ST cart mark, and the name in two colours.
// The compact mark (no circuit nodes) keeps it clear at header size. "inverse" is for the graphite till bar
export function Logo({ subtitle, size = 'md', inverse = false }: { subtitle?: string; size?: 'sm' | 'md'; inverse?: boolean }) {
  const small = size === 'sm'
  return (
    <Group gap={small ? 8 : 10} wrap="nowrap" aria-label={SHOP.name}>
      <LogoMark tone={inverse ? 'dark' : 'light'} compact height={small ? 30 : 38} />
      <Stack gap={0}>
        <Text fw={700} fz={small ? 20 : 24} lh={1.05} c={inverse ? 'graphite.0' : 'gray.9'} style={{ letterSpacing: '-0.02em' }}>
          {SHOP.nameParts[0]}<Text span inherit c={inverse ? 'brand.3' : 'brand.6'}>{SHOP.nameParts[1]}</Text>
        </Text>
        {subtitle && <Text size="xs" c={inverse ? 'graphite.2' : 'dimmed'} lh={1.2}>{subtitle}</Text>}
      </Stack>
    </Group>
  )
}

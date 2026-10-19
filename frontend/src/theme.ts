import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

// TechShop design system: the decisions and their contrast checks are in docs/DESIGN.md.
// Shade 6 is the one used for text and filled buttons; every one listed here passes WCAG AA.

// Cobalt, the only accent: actions, links, focus. Named "brand" because the online shop
// will take each client's own colour here.
const brand: MantineColorsTuple = [
  '#EEF1FD', '#DCE2FB', '#B7C3F5', '#8EA1EF', '#6982E8', '#4A67E1', '#2747D0', '#1E39A8', '#182F8A', '#12236A',
]

// Graphite: the sidebar and the till bar. 0 is their text (14.5:1 on 9), 2 their secondary text (6.9:1)
const graphite: MantineColorsTuple = [
  '#E7E9EE', '#C9CED7', '#9AA3B2', '#7A8394', '#5B6474', '#434B5B', '#2A3142', '#20252F', '#1B1F28', '#151922',
]

// Cool neutrals. 0 is the app canvas, 4 the decorative borders, 5 the edge of form fields (3.1:1),
// 6 the secondary ("dimmed") text (6.3:1 on white), 9 the text
const gray: MantineColorsTuple = [
  '#F3F4F6', '#ECEEF1', '#E2E5EA', '#DDE1E7', '#D6DAE1', '#8A93A3', '#566072', '#434B59', '#2A3142', '#161A22',
]

// Stock and status colours. They are never used as an accent, and always come with a word
const green: MantineColorsTuple = [
  '#E6F5EE', '#C6EAD8', '#8FD4B4', '#57BC8E', '#2DA16F', '#158A5E', '#0E7A55', '#0A6446', '#074E37', '#053A29',
]
const orange: MantineColorsTuple = [
  '#FDF1DE', '#FAE1BA', '#F4C27A', '#E9A23F', '#D3851A', '#B76B08', '#9A5200', '#7E4300', '#633400', '#4A2700',
]
const red: MantineColorsTuple = [
  '#FCEAEA', '#F8D4D4', '#F0A9A9', '#E77C7C', '#DD5656', '#CE3838', '#B42323', '#961C1C', '#781616', '#5C1111',
]

const sans = '"IBM Plex Sans", "IBM Plex Sans Arabic", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: 6,
  colors: { brand, graphite, gray, green, orange, red },
  black: '#161A22',
  fontFamily: sans,
  fontFamilyMonospace: '"IBM Plex Mono", ui-monospace, Consolas, monospace',
  headings: {
    fontFamily: sans,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '30px', lineHeight: '1.2' },
      h2: { fontSize: '24px', lineHeight: '1.25' },
      h3: { fontSize: '20px', lineHeight: '1.3' },
      h4: { fontSize: '16px', lineHeight: '1.4' },
    },
  },
  // 6 px on controls, 8 px on panels
  radius: { xs: '4px', sm: '6px', md: '8px', lg: '12px', xl: '16px' },
  defaultRadius: 'sm',
  components: {
    Card: { defaultProps: { radius: 'md' } },
    Paper: { defaultProps: { radius: 'md' } },
    Modal: { defaultProps: { radius: 'md' } },
    Tooltip: { defaultProps: { color: 'graphite.9' } },
    // Badges in sentence case ("2 left", "Admin"): capitals are harder to read at this size
    Badge: { defaultProps: { tt: 'none', fw: 600 } },
  },
})

// Placeholders one step darker than Mantine's default, so they stay readable (4.8:1)
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-placeholder': '#6B7383' },
  dark: {},
})

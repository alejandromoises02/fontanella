import { createTheme, type MantineColorsTuple } from '@mantine/core';

const fontanellaBlue: MantineColorsTuple = [
  '#eaf0fc',
  '#d3dcf5',
  '#a5b8ea',
  '#7592df',
  '#4d72d5',
  '#3561cf',
  '#2b59c3',
  '#1f48a6',
  '#183d94',
  '#0d3283',
];

export const theme = createTheme({
  fontFamily: "'Figtree Variable', system-ui, sans-serif",
  headings: { fontFamily: "'Figtree Variable', system-ui, sans-serif", fontWeight: '700' },
  primaryColor: 'fontanella',
  primaryShade: 6,
  colors: { fontanella: fontanellaBlue },
  defaultRadius: 'md',
});

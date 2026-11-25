import { Title } from '@mantine/core';

export function PlaceholderPage({ title }: { title: string }) {
  return <Title order={1}>{title}</Title>;
}

import { AppShell, Button, Group, Text } from '@mantine/core';
import { NavLink, Outlet } from 'react-router';
import { useLogout, useSession } from '../session/use-session';
import { RoomBackdrop } from '../theme/room-backdrop';
import classes from './protected-layout.module.css';
import { SECTIONS } from './sections';

export function ProtectedLayout() {
  const { data: user } = useSession();
  const logout = useLogout();

  if (!user) {
    return null;
  }

  return (
    <AppShell header={{ height: 60 }}>
      <RoomBackdrop />
      <AppShell.Header className={classes.header}>
        <span className={classes.brand}>Fontanella</span>
        <nav aria-label="Secciones" className={classes.nav}>
          {SECTIONS[user.role].map((section) => (
            <NavLink key={section.to} to={section.to} end={section.end} className={classes.link}>
              {section.label}
            </NavLink>
          ))}
        </nav>
        <Group gap="md" className={classes.user}>
          <div>
            <Text size="sm" fw={500}>
              {user.name}
            </Text>
            {user.company && (
              <Text size="xs" c="dimmed">
                {user.company.name}
              </Text>
            )}
          </div>
          <Button
            variant="subtle"
            color="gray"
            size="sm"
            loading={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Cerrar sesión
          </Button>
        </Group>
      </AppShell.Header>
      <AppShell.Main className={classes.main}>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

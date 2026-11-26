import { AppShell, Button, Group, Menu, Text, UnstyledButton } from '@mantine/core';
import { NavLink, Outlet } from 'react-router';
import { useLogout, useSession } from '../session/use-session';
import { RoomBackdrop } from '../theme/room-backdrop';
import classes from './protected-layout.module.css';
import { SECTIONS } from './sections';
import { useNarrowScreen } from './use-narrow-screen';

export function ProtectedLayout() {
  const { data: user } = useSession();
  const logout = useLogout();
  const narrow = useNarrowScreen();

  if (!user) {
    return null;
  }

  const navigation = (
    <nav aria-label="Secciones" className={classes.nav}>
      {SECTIONS[user.role].map((section) => (
        <NavLink key={section.to} to={section.to} end={section.end} className={classes.link}>
          {section.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <AppShell header={{ height: 60 }} footer={narrow ? { height: 64 } : undefined}>
      <RoomBackdrop />
      <AppShell.Header className={classes.header}>
        <span className={classes.brand}>Fontanella</span>
        {narrow ? (
          <Group gap="xs" wrap="nowrap" className={classes.user}>
            {user.company && (
              <Text size="sm" fw={500} c="gray.7" truncate>
                {user.company.name}
              </Text>
            )}
            <Menu position="bottom-end" width={220} shadow="md" floatingStrategy="fixed">
              <Menu.Target>
                <UnstyledButton aria-label="Cuenta" className={classes.avatar}>
                  {initialsOf(user.name)}
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <div className={classes.who}>
                  <Text size="sm" fw={600}>
                    {user.name}
                  </Text>
                  {user.company && (
                    <Text size="xs" c="dimmed">
                      {user.company.name}
                    </Text>
                  )}
                </div>
                <Menu.Item color="red" onClick={() => logout.mutate()}>
                  Cerrar sesión
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        ) : (
          <>
            {navigation}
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
          </>
        )}
      </AppShell.Header>
      <AppShell.Main className={classes.main}>
        <Outlet />
      </AppShell.Main>
      {narrow && <AppShell.Footer className={classes.footer}>{navigation}</AppShell.Footer>}
    </AppShell>
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

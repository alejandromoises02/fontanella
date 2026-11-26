import type { CompanyResponse } from '@fontanella/shared';
import {
  Alert,
  Button,
  Center,
  Container,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { type FormEvent, useState } from 'react';
import { formatCalendarDate } from '../../booking/time';
import { getErrorMessage } from '../../errors/get-error-message';
import classes from './companies-page.module.css';
import { DeleteCompanyDialog } from './delete-company-dialog';
import { useCompanies, useCreateCompany } from './use-companies';

export function CompaniesPage() {
  const companies = useCompanies();
  const createCompany = useCreateCompany();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CompanyResponse | null>(null);

  const create = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Indique el nombre de la empresa.');
      return;
    }
    createCompany.mutate(trimmed, { onSuccess: () => setName('') });
  };

  return (
    <Container size="md" py={{ base: 'md', sm: 'xl' }}>
      <div className={classes.intro}>
        <Title order={1}>Empresas</Title>
        <Text className={classes.subtitle}>Empresas clientes activas.</Text>
      </div>

      <Paper className={classes.card} radius="lg">
        <form className={classes.create} onSubmit={create} noValidate>
          <TextInput
            label="Nueva empresa"
            placeholder="Nombre de la empresa"
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
              setError(null);
            }}
            maxLength={100}
            error={error}
            className={classes.nameField}
          />
          <Button type="submit" loading={createCompany.isPending} className={classes.createButton}>
            Dar de alta
          </Button>
        </form>

        {companies.isError ? (
          <Stack align="flex-start" p="md">
            <Alert color="red" w="100%">
              {getErrorMessage(companies.error)}
            </Alert>
            <Button onClick={() => void companies.refetch()}>Reintentar</Button>
          </Stack>
        ) : !companies.data ? (
          <Center py="xl">
            <Loader aria-label="Cargando" />
          </Center>
        ) : (
          <ul className={classes.list} aria-label="Empresas">
            {companies.data.items.map((company) => (
              <li key={company.id} className={classes.item}>
                <div>
                  <Text size="sm" fw={500}>
                    {company.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    Alta: {formatCalendarDate(company.createdAt)}
                  </Text>
                </div>
                <Button size="xs" variant="light" color="red" onClick={() => setDeleting(company)}>
                  Dar de baja
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Paper>

      {deleting && <DeleteCompanyDialog company={deleting} onClose={() => setDeleting(null)} />}
    </Container>
  );
}

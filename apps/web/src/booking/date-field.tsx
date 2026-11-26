import { CloseButton, Group, InputBase, Popover } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { useDisclosure } from '@mantine/hooks';
import { addDays, formatLongDate, isSelectableDate, MAX_DAYS_AHEAD } from './time';

interface DateFieldProps {
  value: string;
  today: string;
  onChange: (date: string) => void;
  className?: string;
}

export function DateField({ value, today, onChange, className }: DateFieldProps) {
  const [opened, { toggle, close }] = useDisclosure(false);

  return (
    <Popover
      opened={opened}
      onChange={(next) => !next && close()}
      position="bottom-start"
      shadow="md"
    >
      <Popover.Target>
        <InputBase
          component="button"
          type="button"
          label="Fecha"
          pointer
          onClick={toggle}
          className={className}
        >
          {formatLongDate(value)}
        </InputBase>
      </Popover.Target>
      <Popover.Dropdown>
        <Group justify="flex-end" mb={4}>
          <CloseButton size="sm" aria-label="Cerrar calendario" onClick={close} />
        </Group>
        <DatePicker
          value={value}
          defaultDate={value}
          onChange={(date) => {
            if (date) {
              onChange(date);
              close();
            }
          }}
          minDate={today}
          maxDate={addDays(today, MAX_DAYS_AHEAD)}
          excludeDate={(day) => !isSelectableDate(day, today)}
          getDayAriaLabel={formatLongDate}
        />
      </Popover.Dropdown>
    </Popover>
  );
}

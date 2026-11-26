import { Group, Paper, Select, Text } from '@mantine/core';
import { useState, type CSSProperties } from 'react';
import { useFacilities } from '../../booking/use-availability';
import { useNarrowScreen } from '../../layout/use-narrow-screen';
import { percent } from './metrics-format';
import classes from './metrics-page.module.css';
import type { Period } from './metrics-period';
import { SectionState } from './metrics-section';
import { useHeatmap } from './use-metrics';

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const SHORT_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];

interface Cell {
  weekday: number;
  startTime: string;
  occupancyRate: number;
}

function shade(rate: number, max: number): CSSProperties {
  const strength = Math.round(8 + (rate / max) * 92);
  return {
    background: `color-mix(in oklab, var(--mantine-primary-color-filled) ${strength}%, var(--mantine-color-gray-1))`,
  };
}

function HeatCell({ cell, max }: { cell: Cell; max: number }) {
  const label = `${DAYS[cell.weekday - 1]} ${cell.startTime}, ${percent(cell.occupancyRate)}`;
  return (
    <span
      role="gridcell"
      aria-label={label}
      title={label}
      className={classes.heatCell}
      style={shade(cell.occupancyRate, max)}
    />
  );
}

export function HeatmapSection({ period }: { period: Period }) {
  const [facilityId, setFacilityId] = useState<string | null>(null);
  const heatmap = useHeatmap(period, facilityId);
  const facilities = useFacilities();
  const narrow = useNarrowScreen();
  const cells = heatmap.data?.cells ?? [];
  const times = [...new Set(cells.map((cell) => cell.startTime))];
  const max = Math.max(...cells.map((cell) => cell.occupancyRate), 0) || 1;
  const cellAt = (weekday: number, time: string) =>
    cells.find((cell) => cell.weekday === weekday && cell.startTime === time);
  const weekdays = [1, 2, 3, 4, 5];

  return (
    <Paper
      component="section"
      aria-label="Ocupación por día y horario"
      className={classes.card}
      radius="lg"
      p="md"
      mb="sm"
    >
      <div className={classes.sectionHead}>
        <div>
          <Text fw={600}>Ocupación por día y horario</Text>
          <Text size="xs" c="dimmed">
            Cuanto más oscuro, más ocupado
          </Text>
        </div>
        <Select
          label="Instalación"
          size="xs"
          placeholder="Todas"
          clearable
          data={facilities.data?.map((item) => ({ value: item.id, label: item.name })) ?? []}
          value={facilityId}
          onChange={setFacilityId}
          className={classes.heatFacility}
        />
      </div>
      <SectionState query={heatmap}>
        {narrow ? (
          <div role="grid" aria-label="Ocupación por día y horario" className={classes.heatColumns}>
            <div role="row" className={classes.heatRow}>
              <span />
              {SHORT_DAYS.map((day) => (
                <span key={day} role="columnheader" className={classes.heatDay}>
                  {day}
                </span>
              ))}
            </div>
            {times.map((time) => (
              <div key={time} role="row" className={classes.heatRow}>
                <span role="rowheader" className={classes.heatTime}>
                  {time.endsWith(':00') ? time : ''}
                </span>
                {weekdays.map((weekday) => {
                  const cell = cellAt(weekday, time);
                  return cell ? <HeatCell key={weekday} cell={cell} max={max} /> : null;
                })}
              </div>
            ))}
          </div>
        ) : (
          <div role="grid" aria-label="Ocupación por día y horario" className={classes.heatRows}>
            <div role="row" className={classes.heatRow}>
              <span />
              {times.map((time) => (
                <span key={time} role="columnheader" className={classes.heatTime}>
                  {time.endsWith(':00') ? time.slice(0, 2) : ''}
                </span>
              ))}
            </div>
            {weekdays.map((weekday) => (
              <div key={weekday} role="row" className={classes.heatRow}>
                <span role="rowheader" className={classes.heatDay}>
                  {SHORT_DAYS[weekday - 1]}
                </span>
                {times.map((time) => {
                  const cell = cellAt(weekday, time);
                  return cell ? <HeatCell key={time} cell={cell} max={max} /> : null;
                })}
              </div>
            ))}
          </div>
        )}
        <Group gap="xs" mt="sm" className={classes.scale}>
          <Text size="xs" c="dimmed">
            0 %
          </Text>
          <span className={classes.ramp} aria-hidden="true" />
          <Text size="xs" c="dimmed">
            {percent(max === 1 && cells.every((cell) => cell.occupancyRate === 0) ? 0 : max)}{' '}
            (máximo del período)
          </Text>
        </Group>
      </SectionState>
    </Paper>
  );
}

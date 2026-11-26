import { Paper, SegmentedControl, Text } from '@mantine/core';
import { useState } from 'react';
import { percent } from './metrics-format';
import classes from './metrics-page.module.css';
import type { Period } from './metrics-period';
import { SectionState } from './metrics-section';
import { useOccupancy } from './use-metrics';

export function OccupancySection({ period }: { period: Period }) {
  const [groupBy, setGroupBy] = useState<'room' | 'facility'>('room');
  const occupancy = useOccupancy(period, groupBy);
  const items = occupancy.data?.groupBy === groupBy ? occupancy.data.items : [];
  const max = Math.max(...items.map((item) => item.occupancyRate), 0) || 1;
  const title = groupBy === 'room' ? 'Ocupación por sala' : 'Ocupación por instalación';

  return (
    <Paper component="section" aria-label={title} className={classes.card} radius="lg" p="md">
      <div className={classes.sectionHead}>
        <div>
          <Text fw={600}>{title}</Text>
          <Text size="xs" c="dimmed">
            Horas reservadas sobre horas disponibles, sin las bloqueadas
          </Text>
        </div>
        <SegmentedControl
          size="xs"
          value={groupBy}
          onChange={(value) => setGroupBy(value as 'room' | 'facility')}
          data={[
            { value: 'room', label: 'Salas' },
            { value: 'facility', label: 'Instalaciones' },
          ]}
        />
      </div>
      <SectionState query={occupancy}>
        <ul className={classes.bars}>
          {items.map((item) => (
            <li
              key={item.id}
              className={classes.bar}
              aria-label={`${item.name}${item.facility ? `, ${item.facility.name}` : ''}, ${percent(item.occupancyRate)}`}
            >
              <div>
                <Text size="sm">{item.name}</Text>
                {item.facility && (
                  <Text size="xs" c="dimmed">
                    {item.facility.name}
                  </Text>
                )}
              </div>
              <div className={classes.track} aria-hidden="true">
                <div
                  className={classes.fill}
                  style={{ width: `${(item.occupancyRate / max) * 100}%` }}
                />
              </div>
              <Text size="sm" fw={600} className={classes.percent}>
                {percent(item.occupancyRate)}
              </Text>
            </li>
          ))}
        </ul>
      </SectionState>
    </Paper>
  );
}

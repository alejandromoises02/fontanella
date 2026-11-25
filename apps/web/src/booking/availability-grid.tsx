import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import type { CSSProperties } from 'react';
import classes from './availability-grid.module.css';
import { roomPhotoFor } from './room-photos';
import { formatTime, minutesInArgentina } from './time';

const STATUS_LABELS: Partial<Record<SlotStatus, string>> = {
  occupied: 'Ocupado',
  blocked: 'Bloqueado',
  own: 'Tu reserva',
};

const FIRST_SLOT_MINUTES = 8 * 60;
const LAST_SLOT_END_MINUTES = 20 * 60;
const SLOT_MINUTES = 30;

type Room = AvailabilityResponse['rooms'][number];

export interface SlotSelection {
  room: Room;
  slotIndex: number;
}

interface AvailabilityGridProps {
  availability: AvailabilityResponse;
  now: Date | null;
  confirmed: string[];
  onSelect: (selection: SlotSelection) => void;
}

export function AvailabilityGrid({
  availability,
  now,
  confirmed,
  onSelect,
}: AvailabilityGridProps) {
  const { rooms } = availability;
  const times = rooms[0]?.slots.map((slot) => formatTime(slot.startsAt)) ?? [];
  let cellIndex = 0;

  return (
    <section
      aria-label="Disponibilidad"
      className={classes.grid}
      style={{ '--rooms': rooms.length } as CSSProperties}
    >
      <div />
      {rooms.map((room) => (
        <div key={room.id} className={classes.room}>
          <img className={classes.photo} src={roomPhotoFor(room.id)} alt={room.name} />
          <span className={classes.roomName}>{room.name}</span>
          <span className={classes.roomCapacity}>{room.capacity} personas</span>
        </div>
      ))}

      <div className={classes.body}>
        {now && <NowIndicator now={now} />}
        {times.map((time, slotIndex) => (
          <div key={time} className={classes.row}>
            <div className={classes.time}>{time}</div>
            {rooms.map((room) => {
              const status = room.slots[slotIndex]?.status ?? 'past';
              const previous = room.slots[slotIndex - 1]?.status;
              const label = STATUS_LABELS[status];
              const style = { '--i': cellIndex++ } as CSSProperties;

              if (status === 'free') {
                return (
                  <button
                    key={room.id}
                    type="button"
                    className={classes.cell}
                    data-status={status}
                    data-time={time}
                    style={style}
                    aria-label={`${room.name}, ${time}`}
                    onClick={() => onSelect({ room, slotIndex })}
                  />
                );
              }
              const slotKey = `${room.id}|${room.slots[slotIndex]?.startsAt ?? ''}`;
              return (
                <div
                  key={room.id}
                  className={classes.cell}
                  data-status={status}
                  data-confirmed={status === 'own' && confirmed.includes(slotKey) ? '' : undefined}
                  style={style}
                >
                  {label && previous !== status ? label : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function NowIndicator({ now }: { now: Date }) {
  const minutes = minutesInArgentina(now);
  if (minutes < FIRST_SLOT_MINUTES || minutes >= LAST_SLOT_END_MINUTES) {
    return null;
  }
  const slots = (minutes - FIRST_SLOT_MINUTES) / SLOT_MINUTES;

  return (
    <div className={classes.now} style={{ '--slots': slots } as CSSProperties} aria-hidden="true">
      <span className={classes.nowLabel}>Ahora {formatTime(now.toISOString())}</span>
    </div>
  );
}

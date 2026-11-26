import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import { useState, type AnimationEvent, type CSSProperties } from 'react';
import classes from './availability-grid.module.css';
import { roomPhotoFor } from './room-photos';
import { buildSegments, type BookingRange } from './segments';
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

export interface OwnBooking extends BookingRange {
  roomId: string;
}

interface AvailabilityGridProps {
  availability: AvailabilityResponse;
  ownBookings: OwnBooking[];
  now: Date | null;
  confirmed: string[];
  onSelect: (selection: SlotSelection) => void;
}

export function AvailabilityGrid({
  availability,
  ownBookings,
  now,
  confirmed,
  onSelect,
}: AvailabilityGridProps) {
  const { rooms } = availability;
  const times = rooms[0]?.slots.map((slot) => formatTime(slot.startsAt)) ?? [];
  const columns = rooms.map((room) => ({
    room,
    segments: buildSegments(
      room.slots,
      ownBookings.filter((booking) => booking.roomId === room.id),
    ),
  }));
  const lastCellIndex = columns.reduce((total, column) => total + column.segments.length, 0) - 1;
  const [intro, setIntro] = useState(true);
  let cellIndex = 0;

  const endIntro = (event: AnimationEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (event.animationName.includes('cell-in') && target.dataset.last !== undefined) {
      setIntro(false);
    }
  };

  return (
    <section
      aria-label="Disponibilidad"
      className={classes.grid}
      style={{ '--rooms': rooms.length, '--slots-per-day': times.length } as CSSProperties}
    >
      <div />
      {rooms.map((room) => (
        <div key={room.id} className={classes.room}>
          <img className={classes.photo} src={roomPhotoFor(room.id)} alt={room.name} />
          <span className={classes.roomName}>{room.name}</span>
          <span className={classes.roomCapacity}>{room.capacity} personas</span>
        </div>
      ))}

      <div className={classes.body} data-intro={intro ? '' : undefined} onAnimationEnd={endIntro}>
        {now && <NowIndicator now={now} />}
        {times.map((time, slotIndex) => (
          <div
            key={time}
            className={classes.time}
            style={{ '--row-start': slotIndex + 1 } as CSSProperties}
          >
            {time}
          </div>
        ))}
        {columns.map(({ room, segments }, columnIndex) =>
          segments.map((segment) => {
            const index = cellIndex++;
            const style = {
              '--i': index,
              '--row-start': segment.startIndex + 1,
              '--span': segment.slotCount,
              '--column': columnIndex + 2,
            } as CSSProperties;
            const last = index === lastCellIndex ? '' : undefined;
            const start = formatTime(segment.startsAt);
            const key = `${room.id}|${segment.startsAt}`;

            if (segment.status === 'free') {
              return (
                <button
                  key={key}
                  type="button"
                  className={classes.cell}
                  data-status="free"
                  data-time={start}
                  data-last={last}
                  style={style}
                  aria-label={`${room.name}, ${start}`}
                  onClick={() => onSelect({ room, slotIndex: segment.startIndex })}
                />
              );
            }

            const label = STATUS_LABELS[segment.status];
            const isConfirmed =
              segment.status === 'own' &&
              room.slots
                .slice(segment.startIndex, segment.startIndex + segment.slotCount)
                .some((slot) => confirmed.includes(`${room.id}|${slot.startsAt}`));

            return (
              <div
                key={key}
                className={classes.cell}
                data-status={segment.status}
                data-confirmed={isConfirmed ? '' : undefined}
                data-last={last}
                style={style}
              >
                {label && (
                  <>
                    <span className={classes.segmentLabel}>{label}</span>
                    <span className={classes.segmentTime}>
                      {start} a {formatTime(segment.endsAt)}
                    </span>
                  </>
                )}
              </div>
            );
          }),
        )}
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

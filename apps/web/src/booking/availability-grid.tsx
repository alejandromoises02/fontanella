import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import {
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { useNarrowScreen } from '../layout/use-narrow-screen';
import classes from './availability-grid.module.css';
import { dragRange, type SlotRange } from './drag-range';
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
const EDGE_PX = 48;
const HEADER_PX = 60;
const SCROLL_STEP_PX = 14;

type Room = AvailabilityResponse['rooms'][number];

export interface SlotSelection {
  room: Room;
  slotIndex: number;
  endIndex?: number;
}

export interface OwnBooking extends BookingRange {
  roomId: string;
}

interface AvailabilityGridProps {
  availability: AvailabilityResponse;
  ownBookings: OwnBooking[];
  maxDurationMinutes: number | null;
  now: Date | null;
  confirmed: string[];
  activeRoomId: string | undefined;
  onSelect: (selection: SlotSelection) => void;
  onOpenBooking: (bookingId: string) => void;
  onRoomChange: (roomId: string) => void;
}

export function AvailabilityGrid({
  availability,
  ownBookings,
  maxDurationMinutes,
  now,
  confirmed,
  activeRoomId,
  onSelect,
  onOpenBooking,
  onRoomChange,
}: AvailabilityGridProps) {
  const { rooms } = availability;
  const narrow = useNarrowScreen();
  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? rooms[0];
  const visibleRooms = narrow && activeRoom ? [activeRoom] : rooms;
  const times = rooms[0]?.slots.map((slot) => formatTime(slot.startsAt)) ?? [];
  const columns = visibleRooms.map((room) => ({
    room,
    segments: buildSegments(
      room.slots,
      ownBookings.filter((booking) => booking.roomId === room.id),
    ),
  }));
  const lastCellIndex = columns.reduce((total, column) => total + column.segments.length, 0) - 1;
  const [intro, setIntro] = useState(true);
  const [drag, setDrag] = useState<DragState | null>(null);
  let cellIndex = 0;

  const draggedRoom = drag ? rooms.find((room) => room.id === drag.roomId) : undefined;
  const selecting: SlotRange | null =
    drag && draggedRoom
      ? dragRange(draggedRoom.slots, drag.anchorIndex, drag.targetIndex, maxDurationMinutes)
      : null;

  const pointer = useRef<{ x: number; y: number } | null>(null);
  const lastPointerType = useRef<string | null>(null);
  const dragging = drag !== null;

  const updateTarget = (x: number, y: number) => {
    const clampedY = Math.min(Math.max(y, 0), window.innerHeight - 1);
    const element = document.elementFromPoint(x, clampedY);
    const cell =
      element instanceof HTMLElement ? element.closest<HTMLElement>('[data-slot]') : null;
    if (!cell) {
      return;
    }
    const targetIndex = Number(cell.dataset.slot);
    setDrag((current) =>
      current && cell.dataset.room === current.roomId && current.targetIndex !== targetIndex
        ? { ...current, targetIndex }
        : current,
    );
  };

  useEffect(() => {
    if (!dragging) {
      return;
    }
    // Lets the keyboard cancel a drag that the pointer is still holding.
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrag(null);
      }
    };
    window.addEventListener('keydown', cancelOnEscape);
    return () => window.removeEventListener('keydown', cancelOnEscape);
  }, [dragging]);

  useEffect(() => {
    if (!dragging) {
      return;
    }
    // Scrolls the page while the dragging pointer rests near the top or bottom edge.
    let frame = 0;
    const scrollNearEdges = () => {
      const position = pointer.current;
      if (position) {
        const delta =
          position.y > window.innerHeight - EDGE_PX
            ? SCROLL_STEP_PX
            : position.y < HEADER_PX + EDGE_PX
              ? -SCROLL_STEP_PX
              : 0;
        if (delta !== 0) {
          window.scrollBy(0, delta);
          updateTarget(position.x, position.y);
        }
      }
      frame = window.requestAnimationFrame(scrollNearEdges);
    };
    frame = window.requestAnimationFrame(scrollNearEdges);
    return () => window.cancelAnimationFrame(frame);
  }, [dragging]);

  const startDrag = (event: PointerEvent<HTMLButtonElement>, room: Room, slotIndex: number) => {
    lastPointerType.current = event.pointerType;
    if (event.button !== 0 || event.pointerType === 'touch') {
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointer.current = null;
    setDrag({ roomId: room.id, anchorIndex: slotIndex, targetIndex: slotIndex });
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) {
      return;
    }
    if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      pointer.current = { x: event.clientX, y: event.clientY };
    }
    updateTarget(event.clientX, event.clientY);
  };

  const endDrag = () => {
    pointer.current = null;
    if (!drag || !draggedRoom || !selecting) {
      return;
    }
    setDrag(null);
    onSelect({ room: draggedRoom, slotIndex: selecting.startIndex, endIndex: selecting.endIndex });
  };

  const selectWithClick = (event: MouseEvent<HTMLButtonElement>, room: Room, slotIndex: number) => {
    if (event.detail === 0 || lastPointerType.current === 'touch') {
      onSelect({ room, slotIndex });
    }
  };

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
      data-narrow={narrow ? '' : undefined}
      style={{ '--rooms': visibleRooms.length, '--slots-per-day': times.length } as CSSProperties}
    >
      {narrow ? (
        <div role="tablist" aria-label="Salas" className={classes.tabs}>
          {rooms.map((room) => (
            <button
              key={room.id}
              type="button"
              role="tab"
              aria-selected={room.id === activeRoom?.id}
              className={classes.tab}
              onClick={() => onRoomChange(room.id)}
            >
              <img className={classes.tabPhoto} src={roomPhotoFor(room.id)} alt="" />
              <span className={classes.tabName}>{room.name}</span>
              <span className={classes.tabCapacity}>{room.capacity} personas</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div />
          {rooms.map((room) => (
            <div key={room.id} className={classes.room}>
              <img className={classes.photo} src={roomPhotoFor(room.id)} alt={room.name} />
              <span className={classes.roomName}>{room.name}</span>
              <span className={classes.roomCapacity}>{room.capacity} personas</span>
            </div>
          ))}
        </>
      )}

      <div
        className={classes.body}
        data-intro={intro ? '' : undefined}
        data-dragging={drag ? '' : undefined}
        onAnimationEnd={endIntro}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
      >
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
              const inRange =
                selecting !== null &&
                drag?.roomId === room.id &&
                segment.startIndex >= selecting.startIndex &&
                segment.startIndex <= selecting.endIndex;
              const rangeStart = inRange && segment.startIndex === selecting?.startIndex;
              const rangeEnd = selecting ? room.slots[selecting.endIndex] : undefined;
              return (
                <button
                  key={key}
                  type="button"
                  className={classes.cell}
                  data-status="free"
                  data-room={room.id}
                  data-slot={segment.startIndex}
                  data-selecting={inRange ? '' : undefined}
                  data-time={start}
                  data-last={last}
                  style={style}
                  aria-label={`${room.name}, ${start}`}
                  onPointerDown={(event) => startDrag(event, room, segment.startIndex)}
                  onClick={(event) => selectWithClick(event, room, segment.startIndex)}
                >
                  {rangeStart && rangeEnd && (
                    <span className={classes.segmentTime}>
                      {start} a {formatTime(addSlot(rangeEnd.startsAt))}
                    </span>
                  )}
                </button>
              );
            }

            const label = STATUS_LABELS[segment.status];
            const isConfirmed =
              segment.status === 'own' &&
              room.slots
                .slice(segment.startIndex, segment.startIndex + segment.slotCount)
                .some((slot) => confirmed.includes(`${room.id}|${slot.startsAt}`));

            const content = label && (
              <>
                <span className={classes.segmentLabel}>{label}</span>
                <span className={classes.segmentTime}>
                  {start} a {formatTime(segment.endsAt)}
                </span>
              </>
            );
            const { bookingId } = segment;

            if (segment.status === 'own' && bookingId) {
              return (
                <button
                  key={key}
                  type="button"
                  className={classes.cell}
                  data-status="own"
                  data-confirmed={isConfirmed ? '' : undefined}
                  data-last={last}
                  style={style}
                  aria-label={`Tu reserva, ${room.name}, de ${start} a ${formatTime(segment.endsAt)}`}
                  onClick={() => onOpenBooking(bookingId)}
                >
                  {content}
                </button>
              );
            }

            return (
              <div
                key={key}
                className={classes.cell}
                data-status={segment.status}
                data-confirmed={isConfirmed ? '' : undefined}
                data-last={last}
                style={style}
              >
                {content}
              </div>
            );
          }),
        )}
      </div>
    </section>
  );
}

interface DragState {
  roomId: string;
  anchorIndex: number;
  targetIndex: number;
}

function addSlot(iso: string): string {
  return new Date(Date.parse(iso) + SLOT_MINUTES * 60 * 1000).toISOString();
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

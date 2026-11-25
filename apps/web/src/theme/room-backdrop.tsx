import classes from './room-backdrop.module.css';

export function RoomBackdrop() {
  return (
    <div className={classes.backdrop} aria-hidden="true">
      <img className={classes.image} src="/rooms/backdrop.jpg" alt="" />
    </div>
  );
}

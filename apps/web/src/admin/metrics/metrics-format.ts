export function percent(rate: number): string {
  return `${Math.round(rate * 100)} %`;
}

export function hours(value: number): string {
  return `${value.toLocaleString('es-AR')} h`;
}

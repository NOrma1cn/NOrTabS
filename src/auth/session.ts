let guestMode = false;

export function setGuestMode(v: boolean) {
  guestMode = !!v;
}

export function isGuestMode(): boolean {
  return guestMode;
}

/** An air mover from the side: the round housing, its mouth at the floor, and the hub. */
export function Mark({ size = 30 }: { size?: number }) {
  return <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><path className="shell" d="M14 3a13 13 0 1 0 0 26H31V19.500H26.700A13 13 0 0 0 14 3z" /><path className="blade" d="M14 16c-1.500-3.600-.6-6.800 2.600-8.200 1.600 3.200.7 6.200-2.600 8.200zM14 16c3.900.5 6.200 2.900 5.800 6.400-3.600-.3-5.700-2.600-5.800-6.400zM14 16c-2.400 3.100-5.600 3.900-8.400 1.800 2.100-2.900 5.100-3.500 8.400-1.800z" /></svg>;
}
export const Logo = () => <span className="logo"><Mark /><b>Fansout</b></span>;

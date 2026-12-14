import { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';

/** One spring for the whole app: quick, soft landing, no wobble. */
export const SPRING = { damping: 22, stiffness: 260, mass: 0.9 } as const;

export const enter = FadeInDown.springify().damping(SPRING.damping).stiffness(SPRING.stiffness).mass(SPRING.mass);
export const enterSoft = FadeIn.duration(220).easing(Easing.out(Easing.cubic));
export const pop = ZoomIn.springify().damping(16).stiffness(320);
export const exit = FadeOut.duration(140);
export const layout = LinearTransition.springify().damping(SPRING.damping).stiffness(SPRING.stiffness).mass(SPRING.mass);

/** Staggered entrance for list items; capped so long lists don't crawl in. */
export const enterAt = (index: number) => enter.delay(Math.min(index, 8) * 35);
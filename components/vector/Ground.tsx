import styles from "./Vector.module.css";
import { KB, UNIT, hull, kb, kbDesk, line, project, roundRect, shadow, type V3 } from "./project";
import { keyboardBody, monitorBody, unitBody } from "./solids";

/** Where a solid's shadow falls on the desk. */
const cast = (points: V3[]) => line(hull(points.map((p) => project(shadow(p)))));

/** The patch of desk a solid stands on, a little oversize, for the dark line where the two meet. */
const UNIT_FOOT: V3[] = [
  [-UNIT.width / 2 - 0.2, 0, -UNIT.depth],
  [UNIT.width / 2 + 0.2, 0, -UNIT.depth],
  [UNIT.width / 2 + 0.2, 0, 0.5],
  [-UNIT.width / 2 - 0.2, 0, 0.5],
];
const KEYBOARD_FOOT = roundRect(KB.width / 2 + 0.25, KB.depth / 2 + 0.3, KB.corner, 4).map(([x, z]) =>
  kb(x, kbDesk(z), z),
);

export function Ground() {
  return (
    <g>
      {/* On a dark page there is nothing for a shadow to darken, so the desk is lit a little first. */}
      <g className={styles.pool}>
        <ellipse cx="0" cy="395" rx="1150" ry="540" fill="url(#v-pool)" />
        <ellipse cx="0" cy="395" rx="1150" ry="540" fill="url(#v-floorGrain)" />
        <ellipse cx="0" cy="395" rx="1060" ry="498" fill="url(#v-floorGrain2)" />
        <ellipse cx="0" cy="395" rx="970" ry="455" fill="url(#v-floorGrain3)" />
      </g>
      <g className={styles.cast} filter="url(#v-castBlur)">
        <path d={cast(unitBody())} />
        <path d={cast(monitorBody())} />
        <path d={cast(keyboardBody())} />
      </g>
      <g className={styles.contact} filter="url(#v-contactBlur)">
        <path d={line(UNIT_FOOT.map(project))} />
        <path d={line(KEYBOARD_FOOT.map(project))} />
      </g>
    </g>
  );
}

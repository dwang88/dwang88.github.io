"use client";

import { createContext, useContext } from "react";

/** State of the machine that the screen needs to know about. */
export interface Machine {
  open: boolean;
  /** True on tall, narrow screens, where the tube shows fewer, larger characters. */
  compact: boolean;
  touch: boolean;
  reducedMotion: boolean;
}

export const MachineContext = createContext<Machine>({ open: false, compact: false, touch: false, reducedMotion: false });

export const useMachine = () => useContext(MachineContext);

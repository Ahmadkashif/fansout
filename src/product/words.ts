/** Words that forms in the browser need too. */
export const MATERIALS = { drywall: "Drywall", plaster: "Plaster", subfloor: "Subfloor", framing: "Framing", hardwood: "Hardwood floor", trim: "Trim and cabinets", concrete: "Concrete", insulation: "Insulation", other: "Something else" } as const;
export type Material = keyof typeof MATERIALS;
/** Read in percent moisture on most meters. The rest is read on the meter's own scale. */
export const WOOD: Material[] = ["subfloor", "framing", "hardwood", "trim"];
export const MACHINES = { fan: "Air mover", dehu: "Dehumidifier", scrubber: "Air scrubber", heater: "Heater", mat: "Floor drying mat", other: "Other machine" } as const;
export type Kind = keyof typeof MACHINES;
export const WHY = { dry: "The room is dry", moved: "Moved to another room", broken: "Broken or swapped", asked: "The customer asked", spare: "Not needed here" } as const;
export type Why = keyof typeof WHY;
export const GONE = ["Cut out and thrown away", "Put there by mistake", "Can't be reached any more"] as const;

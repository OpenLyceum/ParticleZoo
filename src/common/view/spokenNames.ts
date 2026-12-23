/**
 * spokenNames.ts
 *
 * Names of quarks and particles for screen readers: "anti-up quark", "pi plus",
 * "muon antineutrino". Symbols such as ū and ν̄_μ are for the eye only: many
 * screen readers skip the overline that sets an antiparticle apart.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { StringManager } from "../../i18n/StringManager.js";
import type { Particle } from "../model/particleCatalog.js";
import type { Quark } from "../model/quarks.js";
import { stringPropertiesOf } from "./stringPropertiesOf.js";

const strings = StringManager.getInstance().getCommonA11yStrings();

/** Everything a spoken name can be built from, for text that must follow the language. */
export const SPOKEN_NAME_DEPENDENCIES: readonly TReadOnlyProperty<unknown>[] = stringPropertiesOf(strings);

export function spokenQuarkProperty(q: Quark): TReadOnlyProperty<string> {
  return (q.anti ? strings.antiquarks : strings.quarks)[`${q.flavor}StringProperty`];
}

export function spokenQuark(q: Quark): string {
  return spokenQuarkProperty(q).value;
}

function chargeWord(charge: number): string {
  const c = strings.charges;
  const property =
    charge === 0
      ? c.zeroStringProperty
      : charge > 0
        ? charge > 1
          ? c.plus2StringProperty
          : c.plus1StringProperty
        : charge < -1
          ? c.minus2StringProperty
          : c.minus1StringProperty;
  return property.value;
}

export function spokenParticle(particle: Particle): string {
  const names: Readonly<Record<string, TReadOnlyProperty<string>>> = strings.particles;
  const antiNames: Readonly<Record<string, TReadOnlyProperty<string>>> = strings.antiparticles;
  const key = `${particle.nameKey}StringProperty`;
  const own = particle.isAntiparticle ? antiNames[key] : undefined;
  if (own) {
    return own.value;
  }
  const name = StringUtils.fillIn(names[key]?.value ?? particle.nameKey, { charge: chargeWord(particle.charge) });
  // The charge already tells a charged meson or W from its antiparticle (π⁺ and π⁻); a neutral
  // meson or a baryon needs the prefix.
  const chargeIsEnough = particle.family !== "baryon" && particle.charge !== 0;
  return particle.isAntiparticle && !chargeIsEnough
    ? StringUtils.fillIn(strings.antiPatternStringProperty.value, { name })
    : name;
}

const particleNameProperties = new Map<string, TReadOnlyProperty<string>>();

/** Shared for the life of the sim: one Property per catalog particle, so callers must not dispose it. */
export function spokenParticleProperty(particle: Particle): TReadOnlyProperty<string> {
  let property = particleNameProperties.get(particle.id);
  if (!property) {
    property = DerivedProperty.deriveAny([...SPOKEN_NAME_DEPENDENCIES], () => spokenParticle(particle));
    particleNameProperties.set(particle.id, property);
  }
  return property;
}

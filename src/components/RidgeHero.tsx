import React from 'react';
import { IS_FUNDS_APP } from '../appVariant';

/**
 * Formal page heading for the "Ridge" design: a serif line (office and year) above a
 * bold capital page title, a short description, and a thin gold rule. No pictures.
 * Region VI app: one short line instead, the page title with the office and year beside it,
 * so the statement starts higher on the screen (the description shows when pointing).
 */
export const RidgeHero: React.FC<{ kicker: string; title: string; description?: string }> = ({
  kicker,
  title,
  description,
}) =>
  IS_FUNDS_APP ? (
    <header className="ridge-heading no-print">
      <div className="ridge-hero__serif text-th-accent-text">{kicker}</div>
      <h1 className="ridge-hero__title mt-1 text-th-text">{title}</h1>
      {description && <p className="mt-1.5 text-[0.95rem] text-th-muted">{description}</p>}
      <div className="ridge-rule mt-4" aria-hidden="true" />
    </header>
  ) : (
    <header className="ridge-heading ridge-heading--short no-print" title={description}>
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h1 className="ridge-hero__title text-th-text">{title}</h1>
        <span className="ridge-hero__serif text-th-accent-text">{kicker}</span>
      </div>
    </header>
  );

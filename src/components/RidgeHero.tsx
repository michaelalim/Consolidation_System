import React from 'react';

/**
 * Formal page heading for the "Ridge" design: a serif line (office and year) above a
 * bold capital page title, a short description, and a thin gold rule. No pictures.
 */
export const RidgeHero: React.FC<{ kicker: string; title: string; description?: string }> = ({
  kicker,
  title,
  description,
}) => (
  <header className="ridge-heading no-print">
    <div className="ridge-hero__serif text-th-accent-text">{kicker}</div>
    <h1 className="ridge-hero__title mt-1 text-th-text">{title}</h1>
    {description && <p className="mt-1.5 text-[0.95rem] text-th-muted">{description}</p>}
    <div className="ridge-rule mt-4" aria-hidden="true" />
  </header>
);

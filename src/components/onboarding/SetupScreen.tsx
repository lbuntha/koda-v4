import type React from "react";

/**
 * One step: a title, a sentence, the content, and the
 * buttons pinned to the bottom of a phone where a thumb is.
 */
export const SetupScreen: React.FC<{
  title: string;
  body?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, body, action, children }) => (
  <div className="flex flex-1 flex-col">
    <div className="pt-2 sm:pt-6 squat:pt-0 short:pt-0">
      <h1 className="text-2xl font-black leading-tight text-ink sm:text-3xl">{title}</h1>
      {body && <p className="mt-2 text-base text-muted">{body}</p>}
    </div>
    {children && <div className="mt-6 squat:mt-4 short:mt-3">{children}</div>}
    {action && <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-canvas pb-1 pt-4 sm:mt-8 short:mt-2 short:flex-row-reverse short:pt-2">{action}</div>}
  </div>
);

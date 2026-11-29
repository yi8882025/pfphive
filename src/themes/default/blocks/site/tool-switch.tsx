'use client';

import { ComponentProps, useState } from 'react';

import { cn } from '@/shared/lib/utils';

import { ApparelTool } from './apparel-tool';

type ToolProps = ComponentProps<typeof ApparelTool>;

/**
 * Both tools on one page: the visitor picks the output (ghost mannequin
 * or flat lay) and gets that tool, with its own saved settings.
 */
export function ToolSwitch({
  label,
  tools,
}: {
  label: string;
  tools: (ToolProps & { name: string })[];
}) {
  const [current, setCurrent] = useState(tools[0].tool);
  const active = tools.find((t) => t.tool === current) ?? tools[0];
  const { name: _name, ...props } = active;

  return (
    <>
      <fieldset className="mb-4 flex flex-wrap items-center gap-2">
        <legend className="eyebrow mb-2 w-full md:mr-2 md:mb-0 md:w-auto">
          {label}
        </legend>
        {tools.map((t) => (
          <button
            key={t.tool}
            type="button"
            aria-pressed={t.tool === current}
            onClick={() => setCurrent(t.tool)}
            className={cn(
              'press h-auto min-h-10 rounded-lg px-4 py-2 text-sm font-medium',
              t.tool === current
                ? 'bg-text text-card'
                : 'bg-bg-sub text-text hover:bg-line'
            )}
          >
            {t.name}
          </button>
        ))}
      </fieldset>
      <ApparelTool key={active.tool} {...props} />
    </>
  );
}

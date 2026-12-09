import { Fragment } from "react";

// A template's columns in order, separated by quiet dots.
export function ColumnFlow({ columns }: { columns: string[] }) {
  return (
    <>
      <span className="sr-only">Columns: </span>
      {columns.map((column, i) => (
        <Fragment key={column}>
          {i > 0 ? (
            <span aria-hidden className="px-1.5 text-fg-faint">
              ·
            </span>
          ) : null}
          {column}
        </Fragment>
      ))}
    </>
  );
}

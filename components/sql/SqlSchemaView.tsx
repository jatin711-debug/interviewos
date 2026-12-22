"use client";

import { useState } from "react";
import { ChevronDown, FileCode2, ListChecks, Table2 } from "lucide-react";
import { sqlCheckNames, tableDdl, type SqlChallenge, type SqlColumn, type SqlTable, type SqlValue } from "@/lib/sql-challenge";

const isNumeric = (type: string) => /^(INTEGER|REAL|NUMERIC)\b/i.test(type);

/** "INTEGER REFERENCES departments(id)" -> "integer → departments.id"; nullable columns say so. */
function describeType(type: string): string {
  const base = type.split(/\s+/)[0].toLowerCase();
  const reference = type.match(/REFERENCES\s+(\w+)\s*\((\w+)\)/i);
  if (/PRIMARY KEY/i.test(type)) return `${base} · primary key`;
  const parts = [base];
  if (reference) parts.push(`→ ${reference[1]}.${reference[2]}`);
  if (!/NOT NULL/i.test(type)) parts.push("nullable");
  return parts.join(" · ");
}

function Value({ value }: { value: SqlValue }) {
  if (value === null) return <span className="italic text-faint">NULL</span>;
  return <>{value}</>;
}

function SampleTable({ table, rows }: { table: SqlTable; rows: SqlValue[][] }) {
  const columns: SqlColumn[] = table.columns;
  // Wide tables take more of the row; narrow ones pair up beside them on wide screens.
  return <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-sunken" style={{ flex: `${columns.length} 1 ${Math.min(columns.length * 7.5, 46)}rem` }}>
    <div className="flex items-center justify-between gap-3 border-b border-line bg-panel px-4 py-2.5">
      <p className="flex items-center gap-2 font-mono text-[13px] font-semibold text-ink"><Table2 className="h-4 w-4 text-accent-soft" />{table.name}</p>
      <span className="text-xs text-faint">{rows.length} {rows.length === 1 ? "row" : "rows"}</span>
    </div>
    <div className="max-h-72 overflow-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 bg-raised">
          <tr>{columns.map(([name, type]) => <th key={name} scope="col" className={`whitespace-nowrap px-3 py-2 align-bottom font-normal ${isNumeric(type) ? "text-right" : ""}`}>
            <span className="block font-mono text-xs font-semibold text-ink">{name}</span>
            <span className="block text-xs text-faint">{describeType(type)}</span>
          </th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, index) => <tr key={index} className="hover:bg-panel">{row.map((value, column) => <td key={column} className={`whitespace-nowrap px-3 py-1.5 font-mono text-xs text-body ${isNumeric(columns[column][1]) ? "text-right tabular-nums" : ""}`}><Value value={value} /></td>)}</tr>)}
          {!rows.length && <tr><td colSpan={columns.length} className="px-3 py-3 text-xs italic text-faint">Empty in the sample data</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}

/** The challenge's tables with the first dataset's rows, the CREATE TABLE statements, and what the checks cover. */
export function SqlSchemaView({ challenge }: { challenge: SqlChallenge }) {
  const [ddlOpen, setDdlOpen] = useState(false);
  const sample = challenge.datasets[0];
  const checks = sqlCheckNames(challenge);
  return <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6" aria-label="Schema and sample data">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-ink">Schema & sample data</h3>
        <p className="mt-1 text-xs leading-5 text-faint">The first check runs on exactly these rows. The others use hidden datasets built around edge cases.</p>
      </div>
      <button onClick={() => setDdlOpen(open => !open)} aria-expanded={ddlOpen} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-xs font-medium text-body hover:bg-tint-strong"><FileCode2 className="h-3.5 w-3.5" />{ddlOpen ? "Hide" : "Show"} CREATE TABLE<ChevronDown className={`h-3.5 w-3.5 transition ${ddlOpen ? "rotate-180" : ""}`} /></button>
    </div>
    {ddlOpen && <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-panel p-4 font-mono text-[13px] leading-5 text-body">{challenge.tables.map(tableDdl).join("\n\n")}</pre>}
    <div className="mt-4 flex flex-wrap gap-4">
      {challenge.tables.map(table => <SampleTable key={table.name} table={table} rows={sample.rows[table.name] ?? []} />)}
    </div>
    <div className="mt-5 border-t border-line pt-4">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-subtle"><ListChecks className="h-3.5 w-3.5" />{checks.length} checks</p>
      <ul className="mt-2.5 flex flex-wrap gap-1.5">{checks.map((name, index) => <li key={name} className="rounded-md border border-line bg-panel px-2.5 py-1 text-xs leading-4 text-subtle">{name}{index === 0 && challenge.kind === "query" ? " (rows above)" : ""}</li>)}</ul>
    </div>
  </section>;
}

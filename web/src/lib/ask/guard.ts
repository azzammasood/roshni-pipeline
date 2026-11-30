// SQL guard for the browser: the same rules as sqlguard.check (Python, sqlglot), applied to
// DuckDB's own parse tree (json_serialize_sql). Only SELECT statements serialize, so DDL, DML,
// PRAGMA, ATTACH and COPY fail before these checks. Verdicts are pinned against Python in
// tests/fixtures/ask_parity.json (every golden reference query included).

export type Allow = {
  tables: Record<string, { columns: string[] }>;
  blocked: string[];
  /** table -> column -> known values (bundle `values`, sqlguard.absent_values). */
  values?: Record<string, Record<string, string[]>>;
};

const same = (literal: string, value: string) => {
  const a = Number(literal);
  const b = Number(value.replace(/,/g, ""));
  if (literal.trim() !== "" && !Number.isNaN(a) && !Number.isNaN(b)) return a === b;
  return literal.trim().toLowerCase() === value.trim().toLowerCase();
};

/** Same text as sqlguard.absent_message (Python). */
export const absentMessage = (col: string, literal: string, values: string[]) =>
  `value ${literal} is not in ${col} (its values: ${values.join(", ")}): do not filter on it; group by ${col} and return each value with its count n`;
export type Verdict = { ok: boolean; problems: string[]; tables: string[] };

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === "object" && v !== null && !Array.isArray(v);

function walk(v: unknown, visit: (n: Node) => void) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, visit));
  else if (isNode(v)) {
    visit(v);
    for (const x of Object.values(v)) walk(x, visit);
  }
}

export function checkAst(serialized: string, allow: Allow): Verdict {
  let tree: Node;
  try {
    tree = JSON.parse(serialized);
  } catch {
    return { ok: false, problems: ["does not parse"], tables: [] };
  }
  if (tree.error) {
    const msg = String(tree.error_message ?? "");
    return { ok: false, problems: [/only select/i.test(msg) ? "only SELECT queries are allowed" : `does not parse: ${msg.slice(0, 150)}`], tables: [] };
  }
  const statements = Array.isArray(tree.statements) ? tree.statements : [];
  if (statements.length !== 1) return { ok: false, problems: [`expected exactly one statement, got ${statements.length}`], tables: [] };

  const problems: string[] = [];
  const ctes = new Set<string>();
  const aliases = new Set<string>();
  const used = new Set<string>();
  const columns: string[] = [];

  walk(statements, (n) => {
    const map = isNode(n.cte_map) && Array.isArray(n.cte_map.map) ? n.cte_map.map : [];
    for (const e of map) {
      if (!isNode(e)) continue;
      ctes.add(String(e.key).toLowerCase());
      const v = e.value;
      if (isNode(v) && Array.isArray(v.aliases)) v.aliases.forEach((a) => aliases.add(String(a).toLowerCase()));
    }
    if (n.class !== undefined && typeof n.alias === "string" && n.alias) aliases.add(n.alias.toLowerCase());
    if (Array.isArray(n.column_name_alias)) n.column_name_alias.forEach((a) => aliases.add(String(a).toLowerCase()));
  });

  walk(statements, (n) => {
    if (n.type === "BASE_TABLE") {
      const name = String(n.table_name).toLowerCase();
      const schema = String(n.schema_name ?? "").toLowerCase();
      if (n.catalog_name || (schema && schema !== "main")) problems.push(`schema-qualified table not allowed: ${name}`);
      else if (ctes.has(name)) return;
      else if (!(name in allow.tables)) problems.push(`table not in semantic layer: ${name}`);
      else used.add(name);
    } else if (n.type === "TABLE_FUNCTION") {
      problems.push("table functions are not allowed");
    } else if (n.class === "FUNCTION" || n.class === "AGGREGATE" || n.class === "WINDOW") {
      const f = String(n.function_name ?? "").toLowerCase();
      if (allow.blocked.some((p) => f.startsWith(p))) problems.push(`function not allowed: ${f}`);
    } else if (n.class === "STAR") {
      problems.push("SELECT * is not allowed; name the columns");
    } else if (n.class === "COLUMN_REF" && Array.isArray(n.column_names) && n.column_names.length) {
      columns.push(String(n.column_names.at(-1)).toLowerCase());
    }
  });

  // A filter on a value the column does not contain (col = literal, col IN (...)).
  const filters: [string, string][] = [];
  const colOf = (x: unknown) =>
    isNode(x) && x.class === "COLUMN_REF" && Array.isArray(x.column_names) ? String(x.column_names.at(-1)).toLowerCase() : null;
  const litOf = (x: unknown): string | null => {
    if (!isNode(x) || x.class !== "CONSTANT" || !isNode(x.value) || x.value.is_null) return null;
    const t = isNode(x.value.type) ? x.value.type : {};
    const scale = isNode(t.type_info) ? Number(t.type_info.scale ?? 0) : 0;
    // DuckDB serializes DECIMAL 12.0 as 120 with scale 1; print it as the query wrote it.
    return t.id === "DECIMAL" && scale > 0 ? (Number(x.value.value) / 10 ** scale).toFixed(scale) : String(x.value.value);
  };
  walk(statements, (n) => {
    if (n.type === "COMPARE_EQUAL") {
      const [c, l] = colOf(n.left) ? [colOf(n.left), litOf(n.right)] : [colOf(n.right), litOf(n.left)];
      if (c && l !== null) filters.push([c, l]);
    } else if (n.type === "COMPARE_IN" && Array.isArray(n.children)) {
      const c = colOf(n.children[0]);
      if (c) for (const x of n.children.slice(1)) if (litOf(x) !== null) filters.push([c, litOf(x)!]);
    }
  });
  if (allow.values) {
    for (const [c, l] of filters) {
      const tables = [...used].filter((t) => allow.tables[t].columns.map((x) => x.toLowerCase()).includes(c)).sort();
      if (!tables.length || tables.some((t) => !allow.values![t]?.[c])) continue;
      const values = [...new Set(tables.flatMap((t) => allow.values![t][c]))];
      if (!values.some((v) => same(l, v))) problems.push(absentMessage(c, l, values));
    }
  }

  const allowed = new Set([...used].flatMap((t) => allow.tables[t].columns.map((c) => c.toLowerCase())));
  const scope = used.size ? JSON.stringify([...used].sort()) : "these tables";
  for (const c of columns) if (!allowed.has(c) && !aliases.has(c)) problems.push(`column not allowed for ${scope}: ${c}`);

  const unique = [...new Set(problems)];
  return { ok: unique.length === 0, problems: unique, tables: [...used].sort() };
}

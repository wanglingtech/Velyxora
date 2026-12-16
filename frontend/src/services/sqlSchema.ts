export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver' | 'oracle';

export type SqlCardinality = '1:1' | '1:N' | 'N:1' | 'N:M';

export type SqlWarningSeverity = 'error' | 'warning' | 'info';

export interface SqlWarning {
  severity: SqlWarningSeverity;
  code: string;
  message: string;
  line?: number;
  column?: number;
}

export interface SqlColumn {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  unique: boolean;
  autoIncrement: boolean;
  generated?: boolean;
  defaultValue?: string;
  comment?: string;
}

export interface SqlUniqueConstraint {
  name?: string;
  columns: string[];
}

export interface SqlIndex {
  name?: string;
  columns: string[];
  unique: boolean;
}

export interface SqlTable {
  id: string;
  schema: string;
  name: string;
  columns: SqlColumn[];
  primaryKey: string[];
  uniqueConstraints: SqlUniqueConstraint[];
  indexes: SqlIndex[];
  comment?: string;
}

export interface SqlRelationship {
  id: string;
  name?: string;
  /** Table that owns the FOREIGN KEY (the "many" side by default). */
  schema: string;
  table: string;
  columns: string[];
  /** Table referenced by the FOREIGN KEY (the "one" side by default). */
  referencedSchema: string;
  referencedTable: string;
  referencedColumns: string[];
  /** Referenced side → FK side. A regular FK defaults to 1:N. */
  cardinality: SqlCardinality;
  inferred?: boolean;
}

export interface SqlParseStats {
  tables: number;
  columns: number;
  relationships: number;
  warnings: number;
}

export interface SqlSchemaResult {
  dialect: SqlDialect;
  tables: SqlTable[];
  relationships: SqlRelationship[];
  warnings: SqlWarning[];
  stats: SqlParseStats;
}

export interface SqlDialectInfo {
  id: SqlDialect;
  label: string;
  defaultSchema: string;
  coverage: string;
  sample: string;
}

export const SQL_DIALECTS: SqlDialectInfo[] = [
  {
    id: 'postgresql',
    label: 'PostgreSQL',
    defaultSchema: 'public',
    coverage: 'Esquemas, tipos con argumentos, SERIAL/IDENTITY, PK/FK/UNIQUE simples y compuestas, ALTER TABLE ADD CONSTRAINT, índices únicos y comentarios.',
    sample: `CREATE SCHEMA billing;

CREATE TABLE public.users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(120),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE billing.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  slug VARCHAR(80) NOT NULL,
  CONSTRAINT projects_owner_slug_key UNIQUE (owner_id, slug)
);

CREATE TABLE public.project_members (
  project_id UUID NOT NULL REFERENCES billing.projects(id),
  user_id BIGINT NOT NULL REFERENCES public.users(id),
  role VARCHAR(30) NOT NULL DEFAULT 'member',
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE public.tasks (
  id BIGSERIAL PRIMARY KEY,
  project_id UUID NOT NULL,
  assignee_id BIGINT,
  title VARCHAR(200) NOT NULL,
  CONSTRAINT tasks_project_fk FOREIGN KEY (project_id) REFERENCES billing.projects(id) ON DELETE CASCADE,
  CONSTRAINT tasks_assignee_fk FOREIGN KEY (assignee_id) REFERENCES public.users(id)
);

CREATE UNIQUE INDEX tasks_title_project_idx ON public.tasks (project_id, title);`,
  },
  {
    id: 'mysql',
    label: 'MySQL / MariaDB',
    defaultSchema: 'app',
    coverage: 'Backticks, AUTO_INCREMENT, ENGINE/CHARSET, UNIQUE KEY/KEY, PK/FK/UNIQUE simples y compuestas e índices únicos.',
    sample: `CREATE TABLE \`users\` (
  \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`email\` VARCHAR(255) NOT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uq_users_email\` (\`email\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE \`projects\` (
  \`id\` CHAR(36) NOT NULL,
  \`owner_id\` BIGINT UNSIGNED NOT NULL,
  \`name\` VARCHAR(120) NOT NULL,
  PRIMARY KEY (\`id\`),
  CONSTRAINT \`fk_projects_owner\` FOREIGN KEY (\`owner_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT
);

CREATE TABLE \`tasks\` (
  \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`project_id\` CHAR(36) NOT NULL,
  \`title\` VARCHAR(200) NOT NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uq_task_title\` (\`project_id\`, \`title\`),
  CONSTRAINT \`fk_tasks_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`)
);`,
  },
  {
    id: 'sqlite',
    label: 'SQLite',
    defaultSchema: 'main',
    coverage: 'AUTOINCREMENT, PK/FK/UNIQUE inline y compuestas, ALTER TABLE ADD COLUMN/constraints básicos, WITHOUT ROWID/STRICT e índices únicos.',
    sample: `CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  UNIQUE (owner_id, slug)
);

CREATE TABLE project_members (
  project_id TEXT NOT NULL REFERENCES projects(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'member',
  PRIMARY KEY (project_id, user_id)
) WITHOUT ROWID;

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);
CREATE UNIQUE INDEX idx_tasks_project_title ON tasks (project_id, title);`,
  },
  {
    id: 'sqlserver',
    label: 'SQL Server',
    defaultSchema: 'dbo',
    coverage: 'Identificadores [dbo].[Tabla], IDENTITY, NVARCHAR(MAX), lotes GO, PK/FK/UNIQUE con nombre, ALTER TABLE ADD CONSTRAINT e índices únicos.',
    sample: `CREATE TABLE [dbo].[Users] (
  [Id] BIGINT IDENTITY(1,1) NOT NULL,
  [Email] NVARCHAR(255) NOT NULL,
  [DisplayName] NVARCHAR(120) NULL,
  CONSTRAINT [PK_Users] PRIMARY KEY CLUSTERED ([Id]),
  CONSTRAINT [UQ_Users_Email] UNIQUE ([Email])
) ON [PRIMARY];
GO

CREATE TABLE [dbo].[Projects] (
  [Id] UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
  [OwnerId] BIGINT NOT NULL,
  [Name] NVARCHAR(120) NOT NULL,
  CONSTRAINT [PK_Projects] PRIMARY KEY ([Id])
);
GO

ALTER TABLE [dbo].[Projects] WITH CHECK ADD CONSTRAINT [FK_Projects_Users]
  FOREIGN KEY ([OwnerId]) REFERENCES [dbo].[Users] ([Id]);
GO

CREATE TABLE [dbo].[ProjectMembers] (
  [ProjectId] UNIQUEIDENTIFIER NOT NULL,
  [UserId] BIGINT NOT NULL,
  [Role] NVARCHAR(30) NOT NULL DEFAULT 'member',
  CONSTRAINT [PK_ProjectMembers] PRIMARY KEY ([ProjectId], [UserId]),
  CONSTRAINT [FK_PM_Project] FOREIGN KEY ([ProjectId]) REFERENCES [dbo].[Projects] ([Id]),
  CONSTRAINT [FK_PM_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users] ([Id])
);
GO`,
  },
  {
    id: 'oracle',
    label: 'Oracle',
    defaultSchema: 'APP',
    coverage: 'VARCHAR2/NUMBER, IDENTITY, PK/FK/UNIQUE con nombre, ALTER TABLE ADD CONSTRAINT, comentarios e índices únicos. Terminador / por línea.',
    sample: `CREATE TABLE app_users (
  id NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  email VARCHAR2(255) NOT NULL,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  CONSTRAINT uq_app_users_email UNIQUE (email)
);

CREATE TABLE app_projects (
  id NUMBER(19) PRIMARY KEY,
  owner_id NUMBER(19) NOT NULL,
  name VARCHAR2(120) NOT NULL,
  CONSTRAINT fk_projects_owner FOREIGN KEY (owner_id) REFERENCES app_users (id)
);

CREATE TABLE app_tasks (
  id NUMBER(19) PRIMARY KEY,
  project_id NUMBER(19) NOT NULL,
  title VARCHAR2(200) NOT NULL,
  CONSTRAINT uq_task_title UNIQUE (project_id, title)
);
/
ALTER TABLE app_tasks ADD CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES app_projects (id);
/
COMMENT ON COLUMN app_tasks.title IS 'Título de la tarea';`,
  },
];

export const SQL_DIALECT_INFO: Record<SqlDialect, SqlDialectInfo> = Object.fromEntries(
  SQL_DIALECTS.map((dialect) => [dialect.id, dialect]),
) as Record<SqlDialect, SqlDialectInfo>;

export const SQL_CARDINALITIES: SqlCardinality[] = ['1:1', '1:N', 'N:1', 'N:M'];

export function cardinalityLabel(cardinality: SqlCardinality): string {
  return cardinality === 'N:M' ? 'N : M' : cardinality.replace(':', ' : ');
}

type TokenKind = 'word' | 'identifier' | 'string' | 'number' | 'symbol';

interface Token {
  kind: TokenKind;
  value: string;
  upper: string;
  line: number;
  column: number;
}

const CONSTRAINT_START = new Set([
  'NOT', 'NULL', 'PRIMARY', 'UNIQUE', 'DEFAULT', 'REFERENCES', 'CHECK', 'CONSTRAINT',
  'GENERATED', 'AUTO_INCREMENT', 'AUTOINCREMENT', 'IDENTITY', 'COLLATE', 'COMMENT',
  'ON', 'ENABLE', 'DISABLE', 'DEFERRABLE', 'INITIALLY', 'NOVALIDATE', 'VALIDATE',
  'VISIBLE', 'INVISIBLE', 'CHARACTER', 'CHARSET', 'FOREIGN', 'KEY', 'INDEX',
  'FULLTEXT', 'SPATIAL', 'PERIOD', 'EXCLUDE', 'AS', 'PERSISTED', 'MASKED', 'ENCRYPT',
]);

const TABLE_CONSTRAINT_START = new Set([
  'CONSTRAINT', 'PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK', 'EXCLUDE', 'KEY', 'INDEX',
  'FULLTEXT', 'SPATIAL', 'PERIOD',
]);

const UNSUPPORTED_CREATE = new Set([
  'VIEW', 'MATERIALIZED', 'TRIGGER', 'FUNCTION', 'PROCEDURE', 'PACKAGE', 'SEQUENCE',
  'TYPE', 'DOMAIN', 'EXTENSION', 'ROLE', 'USER', 'TABLESPACE', 'SYNONYM', 'RULE',
]);

function tokenize(source: string, dialect: SqlDialect, warnings: SqlWarning[]): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  let warnedBacktick = false;
  const length = source.length;
  const lineStarts = [0];
  for (let cursor = 0; cursor < length; cursor += 1) {
    if (source[cursor] === '\n') lineStarts.push(cursor + 1);
  }
  const columnAt = (atIndex: number, atLine: number) =>
    atIndex - (lineStarts[atLine - 1] ?? 0) + 1;

  const push = (kind: TokenKind, value: string, atLine: number) => {
    tokens.push({
      kind,
      value,
      upper: kind === 'word' || kind === 'identifier' ? value.toUpperCase() : '',
      line: atLine,
      column: columnAt(index, atLine),
    });
  };

  while (index < length) {
    const char = source[index];
    if (char === '\n') { line += 1; index += 1; continue; }
    if (/\s/.test(char)) { index += 1; continue; }

    if (char === '-' && source[index + 1] === '-') {
      const end = source.indexOf('\n', index + 2);
      index = end === -1 ? length : end;
      continue;
    }
    if (char === '#' && dialect === 'mysql') {
      const end = source.indexOf('\n', index + 1);
      index = end === -1 ? length : end;
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      const end = source.indexOf('*/', index + 2);
      if (end === -1) {
        warnings.push({ severity: 'error', code: 'UNCLOSED_COMMENT', message: 'Cierra el comentario con */ para analizar el resto del texto.', line, column: columnAt(index,line) });
        break;
      }
      for (let cursor = index; cursor < end; cursor += 1) if (source[cursor] === '\n') line += 1;
      index = end + 2;
      continue;
    }

    // PostgreSQL dollar-quoted strings ($$ ... $$ or $tag$ ... $tag$).
    if (char === '$') {
      const match = /^\$[A-Za-z_]*\$/.exec(source.slice(index));
      if (match) {
        const tag = match[0];
        const end = source.indexOf(tag, index + tag.length);
        if (end === -1) {
          warnings.push({ severity: 'error', code: 'UNCLOSED_STRING', message: 'Cadena dollar-quoted sin cerrar.', line, column: columnAt(index, line) });
          break;
        }
        const raw = source.slice(index, end + tag.length);
        push('string', raw, line);
        for (const character of raw) if (character === '\n') line += 1;
        index = end + tag.length;
        continue;
      }
    }

    if (char === "'") {
      const startLine = line;
      let cursor = index + 1;
      let closed = false;
      while (cursor < length) {
        if (source[cursor] === "'" && source[cursor + 1] === "'") { cursor += 2; continue; }
        if (source[cursor] === "'") { cursor += 1; closed = true; break; }
        if (source[cursor] === '\n') line += 1;
        cursor += 1;
      }
      if (!closed) warnings.push({ severity: 'error', code: 'UNCLOSED_STRING', message: 'Literal de texto sin cerrar; revisa las comillas.', line: startLine, column: columnAt(index, startLine) });
      push('string', source.slice(index, cursor), startLine);
      index = cursor;
      continue;
    }

    if (char === '"' || char === '`' || (char === '[' && dialect === 'sqlserver')) {
      const startLine = line;
      const closing = char === '[' ? ']' : char;
      if (char === '`' && dialect !== 'mysql' && !warnedBacktick) {
        warnedBacktick = true;
        warnings.push({
          severity: 'info',
          code: 'DIALECT_IDENTIFIER',
          message: 'Se encontraron identificadores entre backticks (estilo MySQL/MariaDB); se interpretan correctamente en este dialecto.',
          line: startLine,
          column: columnAt(index, startLine),
        });
      }
      let cursor = index + 1;
      let value = '';
      let closed = false;
      while (cursor < length) {
        if (source[cursor] === closing) {
          if (source[cursor + 1] === closing) { value += closing; cursor += 2; continue; }
          cursor += 1; closed = true; break;
        }
        if (source[cursor] === '\n') line += 1;
        value += source[cursor];
        cursor += 1;
      }
      if (!closed) warnings.push({ severity: 'error', code: 'UNCLOSED_IDENTIFIER', message: 'Identificador entrecomillado sin cerrar.', line: startLine, column: columnAt(index, startLine) });
      push('identifier', value, startLine);
      index = cursor;
      continue;
    }

    if (/[0-9]/.test(char)) {
      const startLine = line;
      let cursor = index + 1;
      while (cursor < length && /[0-9.eE]/.test(source[cursor])) {
        if ((source[cursor] === 'e' || source[cursor] === 'E' || source[cursor] === '+' || source[cursor] === '-') && !/[0-9]/.test(source[cursor + 1] || '') && source[cursor] !== '.') break;
        cursor += 1;
      }
      push('number', source.slice(index, cursor), startLine);
      index = cursor;
      continue;
    }

    if (/[A-Za-z_\u0080-\uFFFF]/.test(char)) {
      const startLine = line;
      let cursor = index + 1;
      while (cursor < length && /[A-Za-z0-9_$\u0080-\uFFFF]/.test(source[cursor])) cursor += 1;
      const word = source.slice(index, cursor);
      // PostgreSQL E'...' / N'...' / X'...' / B'...' string prefixes.
      if (cursor < length && source[cursor] === "'" && /^[ENXBenxb]$/.test(word)) {
        let inner = cursor + 1;
        let closed = false;
        while (inner < length) {
          if (source[inner] === "'" && source[inner + 1] === "'") { inner += 2; continue; }
          if (source[inner] === "'") { inner += 1; closed = true; break; }
          if (source[inner] === '\n') line += 1;
          inner += 1;
        }
        if (!closed) warnings.push({ severity: 'error', code: 'UNCLOSED_STRING', message: 'Literal de texto sin cerrar; revisa las comillas.', line: startLine, column: columnAt(index, startLine) });
        push('string', source.slice(index, inner), startLine);
        index = inner;
        continue;
      }
      push('word', word, startLine);
      index = cursor;
      continue;
    }

    let value = char;
    const pair = source.slice(index, index + 2);
    if (['::', '>=', '<=', '<>', '!=', '||', '->', '=>'].includes(pair)) {
      value = pair;
    }
    push('symbol', value, line);
    index += value.length;
  }
  return tokens;
}

function splitStatements(tokens: Token[]): Token[][] {
  const statements: Token[][] = [];
  let current: Token[] = [];
  for (const token of tokens) {
    if (token.kind === 'symbol' && token.value === ';') {
      if (current.length) statements.push(current);
      current = [];
      continue;
    }
    // SQL Server batch separator and Oracle slash terminator on their own line.
    if (current.length === 0 && token.kind === 'word' && token.upper === 'GO') continue;
    if (current.length === 0 && token.kind === 'symbol' && token.value === '/') continue;
    current.push(token);
  }
  if (current.length) statements.push(current);
  return statements;
}

const isWord = (token: Token | undefined, word: string) => Boolean(token && token.kind === 'word' && token.upper === word);
const isIdentifier = (token: Token | undefined) => Boolean(token && (token.kind === 'word' || token.kind === 'identifier'));

function readIdentifier(tokens: Token[], index: number): { name: string; next: number } | null {
  const token = tokens[index];
  if (!isIdentifier(token)) return null;
  return { name: token.kind === 'word' ? token.value : token.value, next: index + 1 };
}

function readQualifiedName(tokens: Token[], index: number): { parts: string[]; next: number } | null {
  const first = readIdentifier(tokens, index);
  if (!first) return null;
  const parts = [first.name];
  let cursor = first.next;
  while (tokens[cursor]?.kind === 'symbol' && tokens[cursor].value === '.') {
    const nextPart = readIdentifier(tokens, cursor + 1);
    if (!nextPart) break;
    parts.push(nextPart.name);
    cursor = nextPart.next;
  }
  return { parts, next: cursor };
}

function findMatchingParen(tokens: Token[], openIndex: number): number {
  let depth = 0;
  for (let cursor = openIndex; cursor < tokens.length; cursor += 1) {
    const token = tokens[cursor];
    if (token.kind === 'symbol' && token.value === '(') depth += 1;
    else if (token.kind === 'symbol' && token.value === ')') {
      depth -= 1;
      if (depth === 0) return cursor;
    }
  }
  return -1;
}

function splitTopLevel(tokens: Token[]): Token[][] {
  const parts: Token[][] = [];
  let current: Token[] = [];
  let depth = 0;
  for (const token of tokens) {
    if (token.kind === 'symbol' && token.value === '(') depth += 1;
    else if (token.kind === 'symbol' && token.value === ')') depth = Math.max(0, depth - 1);
    if (token.kind === 'symbol' && token.value === ',' && depth === 0) {
      if (current.length) parts.push(current);
      current = [];
      continue;
    }
    current.push(token);
  }
  if (current.length) parts.push(current);
  return parts;
}

function formatTokens(tokens: Token[], uppercaseWords: boolean): string {
  let output = '';
  let previous = '';
  for (const token of tokens) {
    const value = uppercaseWords && token.kind === 'word' ? token.upper : token.value;
    const tightBefore = value === '(' || value === ')' || value === ',' || value === '.' || value === '[' || value === ']';
    const tightAfterPrev = previous === '(' || previous === '.' || previous === '[';
    const needsSpace = output && !tightBefore && !tightAfterPrev && value !== ';';
    output += needsSpace ? ` ${value}` : value;
    previous = value;
  }
  return output.replace(/\s+/g, ' ').trim();
}

function readColumnList(tokens: Token[], openIndex: number): { columns: string[]; next: number } | null {
  if (tokens[openIndex]?.kind !== 'symbol' || tokens[openIndex].value !== '(') return null;
  const close = findMatchingParen(tokens, openIndex);
  if (close === -1) return null;
  const inner = tokens.slice(openIndex + 1, close);
  const columns = splitTopLevel(inner)
    .map((part) => {
      const first = part[0];
      if (!first) return '';
      // Strip prefix length/opclass modifiers such as `email(191)` or `col DESC`.
      return isIdentifier(first) ? first.value : '';
    })
    .filter(Boolean);
  return { columns, next: close + 1 };
}

interface PendingForeignKey {
  tableKey: string;
  name?: string;
  columns: string[];
  referencedSchema?: string;
  referencedTable: string;
  referencedColumns: string[];
  line?: number;
}

function displayNameForSchema(schema: string, name: string) {
  return `${schema}.${name}`;
}

export function parseSqlSchema(source: string, dialect: SqlDialect = 'postgresql'): SqlSchemaResult {
  const warnings: SqlWarning[] = [];
  const tables: SqlTable[] = [];
  const tableByKey = new Map<string, SqlTable>();
  const pendingForeignKeys: PendingForeignKey[] = [];
  const comments: { schema?: string; table: string; column?: string; text: string }[] = [];
  let defaultSchema = SQL_DIALECT_INFO[dialect].defaultSchema;

  const addWarning = (
    severity: SqlWarningSeverity,
    code: string,
    message: string,
    line?: number,
    column?: number,
  ) => {
    warnings.push({ severity, code, message, line, column: column ?? (line ? firstColumns.get(line) : undefined) });
  };

  if (!source.trim()) {
    return {
      dialect,
      tables: [],
      relationships: [],
      warnings: [],
      stats: { tables: 0, columns: 0, relationships: 0, warnings: 0 },
    };
  }

  // Normalize batch/line terminators without changing line numbers so
  // warnings keep pointing at the original script.
  let normalized = source;
  if (dialect === 'sqlserver') {
    normalized = normalized.replace(/^[ \t]*GO[ \t]*(?:--[^\n]*)?$/gim, ';');
  } else if (dialect === 'oracle') {
    normalized = normalized.replace(/^[ \t]*\/[ \t]*$/gm, ';');
  }
  const tokens = tokenize(normalized, dialect, warnings);
  const firstColumns = new Map<number,number>();
  for (const token of tokens) if (!firstColumns.has(token.line)) firstColumns.set(token.line,token.column);
  const statements = splitStatements(tokens);

  const normalizeSchema = (schema?: string) => (schema && schema.trim() ? schema.trim() : defaultSchema);

  const tableKey = (schema: string, name: string) => `${schema.toLowerCase()}.${name.toLowerCase()}`;

  const resolveTableParts = (parts: string[]) => {
    if (parts.length >= 3) return { schema: parts[parts.length - 2], name: parts[parts.length - 1] };
    if (parts.length === 2) return { schema: parts[0], name: parts[1] };
    return { schema: defaultSchema, name: parts[0] };
  };

  const parseReferences = (tokensIn: Token[], start: number) => {
    const referencesIndex = start + 1;
    const qualified = readQualifiedName(tokensIn, referencesIndex);
    if (!qualified) return null;
    let cursor = qualified.next;
    let columns: string[] = [];
    if (tokensIn[cursor]?.kind === 'symbol' && tokensIn[cursor].value === '(') {
      const list = readColumnList(tokensIn, cursor);
      if (list) { columns = list.columns; cursor = list.next; }
    }
    const target = resolveTableParts(qualified.parts);
    return { ...target, columns, next: cursor };
  };

  const addUniqueConstraint = (table: SqlTable, columns: string[], name?: string) => {
    if (!columns.length) return;
    const exists = table.uniqueConstraints.some((constraint) =>
      constraint.columns.length === columns.length
      && constraint.columns.every((column, index) => column.toLowerCase() === columns[index].toLowerCase()));
    if (!exists) table.uniqueConstraints.push({ name, columns });
    if (columns.length === 1) {
      const column = table.columns.find((entry) => entry.name.toLowerCase() === columns[0].toLowerCase());
      if (column) column.unique = true;
    }
  };

  const seenColumns = new Map<string, Set<string>>();
  const parseColumnClause = (table: SqlTable, clause: Token[], line?: number): boolean => {
    const first = clause[0];
    if (!isIdentifier(first)) {
      addWarning('warning', 'COLUMN_PARSE', `No se pudo interpretar una definición en ${displayNameForSchema(table.schema, table.name)}.`, line);
      return false;
    }
    const columnName = first.value;
    const names = seenColumns.get(table.id) ?? new Set<string>();
    if (names.has(columnName.toLowerCase())) {
      addWarning('error','DUPLICATE_COLUMN',`La columna ${table.name}.${columnName} ya existe. Renombra o elimina la segunda definición.`,first.line,first.column);
      return true;
    }
    names.add(columnName.toLowerCase());
    seenColumns.set(table.id, names);
    for (let i = 2; i < clause.length - 1; i++) {
      const candidate = clause[i];
      if (isIdentifier(candidate) && !CONSTRAINT_START.has(candidate.upper)
        && /^(BIGINT|INT|INTEGER|TEXT|VARCHAR|BOOLEAN|DATE|NUMERIC|UUID|NUMBER|NVARCHAR|VARCHAR2)$/.test(clause[i+1].upper)
        && !['(', '.', '::', 'AS', 'DEFAULT', 'WITH', 'WITHOUT'].includes(clause[i-1].value.toUpperCase())) {
        addWarning('warning','MISSING_COMMA',`¿Falta una coma antes de «${candidate.value}»? Separa las columnas de ${table.name} con comas.`,candidate.line,candidate.column);
        break;
      }
    }
    const column: SqlColumn = {
      name: columnName,
      type: '',
      nullable: true,
      primaryKey: false,
      unique: false,
      autoIncrement: false,
    };
    let cursor = 1;
    const typeTokens: Token[] = [];
    let depth = 0;
    while (cursor < clause.length) {
      const token = clause[cursor];
      if (token.kind === 'symbol' && token.value === '(') depth += 1;
      if (token.kind === 'symbol' && token.value === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && token.kind === 'word' && CONSTRAINT_START.has(token.upper)
        && !(token.upper === 'CHARACTER' && !typeTokens.length)) break;
      typeTokens.push(token);
      cursor += 1;
    }
    column.type = typeTokens.length ? formatTokens(typeTokens, true) : '';
    if (!column.type) {
      column.type = 'SIN TIPO';
      if (dialect !== 'sqlite') addWarning('error', 'COLUMN_TYPE_MISSING', `Añade un tipo a ${table.name}.${columnName}, por ejemplo ${columnName} INT.`, first.line, first.column);
    }
    const baseType = column.type.toUpperCase();
    if (['SERIAL', 'BIGSERIAL', 'SMALLSERIAL'].includes(baseType) || baseType.includes('SERIAL')) column.autoIncrement = true;

    let constraintName: string | undefined;
    while (cursor < clause.length) {
      const token = clause[cursor];
      if (token.kind !== 'word') { cursor += 1; continue; }
      const word = token.upper;
      if (word === 'CONSTRAINT') {
        const named = readIdentifier(clause, cursor + 1);
        if (named) { constraintName = named.name; cursor = named.next; continue; }
        cursor += 1; continue;
      }
      if (word === 'NOT' && isWord(clause[cursor + 1], 'NULL')) { column.nullable = false; cursor += 2; continue; }
      if (word === 'NULL') { column.nullable = true; cursor += 1; continue; }
      if (word === 'PRIMARY' && isWord(clause[cursor + 1], 'KEY')) {
        column.primaryKey = true;
        column.nullable = false;
        if (!table.primaryKey.some((entry) => entry.toLowerCase() === columnName.toLowerCase())) table.primaryKey.push(columnName);
        cursor += 2;
        if (isWord(clause[cursor], 'ASC') || isWord(clause[cursor], 'DESC')) cursor += 1;
        if (isWord(clause[cursor], 'AUTOINCREMENT') || isWord(clause[cursor], 'AUTO_INCREMENT')) { column.autoIncrement = true; cursor += 1; }
        continue;
      }
      if (word === 'UNIQUE') {
        column.unique = true;
        addUniqueConstraint(table, [columnName], constraintName);
        constraintName = undefined;
        cursor += 1;
        if (isWord(clause[cursor], 'KEY')) cursor += 1;
        continue;
      }
      if (word === 'DEFAULT') {
        const valueTokens: Token[] = [];
        cursor += 1;
        let innerDepth = 0;
        while (cursor < clause.length) {
          const next = clause[cursor];
          if (next.kind === 'symbol' && next.value === '(') innerDepth += 1;
          if (next.kind === 'symbol' && next.value === ')') innerDepth = Math.max(0, innerDepth - 1);
          if (innerDepth === 0 && valueTokens.length > 0 && next.kind === 'word' && CONSTRAINT_START.has(next.upper)) break;
          valueTokens.push(next);
          cursor += 1;
        }
        column.defaultValue = formatTokens(valueTokens, false);
        continue;
      }
      if (word === 'REFERENCES') {
        const ref = parseReferences(clause, cursor);
        if (ref) {
          pendingForeignKeys.push({
            tableKey: tableKey(table.schema, table.name),
            name: constraintName,
            columns: [columnName],
            referencedSchema: ref.schema,
            referencedTable: ref.name,
            referencedColumns: ref.columns,
            line,
          });
          constraintName = undefined;
          cursor = ref.next;
        } else {
          addWarning('error','FK_PARSE',`Indica la tabla de destino de ${columnName}: REFERENCES tabla(id).`,token.line,token.column);
          cursor += 1;
        }
        continue;
      }
      if (word === 'AUTO_INCREMENT' || word === 'AUTOINCREMENT') { column.autoIncrement = true; cursor += 1; continue; }
      if (word === 'IDENTITY') {
        column.autoIncrement = true;
        cursor += 1;
        if (clause[cursor]?.kind === 'symbol' && clause[cursor].value === '(') {
          const close = findMatchingParen(clause, cursor);
          cursor = close === -1 ? cursor + 1 : close + 1;
        }
        continue;
      }
      if (word === 'GENERATED') {
        cursor += 1;
        let generatedIdentity = false;
        let innerDepth = 0;
        while (cursor < clause.length) {
          const next = clause[cursor];
          if (next.kind === 'symbol' && next.value === '(') innerDepth += 1;
          if (next.kind === 'symbol' && next.value === ')') {
            innerDepth = Math.max(0, innerDepth - 1);
            cursor += 1;
            continue;
          }
          if (innerDepth === 0 && next.kind === 'word') {
            if (next.upper === 'IDENTITY') { generatedIdentity = true; cursor += 1; continue; }
            // GENERATED ALWAYS AS (...) / GENERATED BY DEFAULT AS IDENTITY are
            // part of this clause; other keywords end it.
            if (!['ALWAYS', 'BY', 'DEFAULT', 'AS'].includes(next.upper)
              && CONSTRAINT_START.has(next.upper)) break;
          }
          cursor += 1;
        }
        if (generatedIdentity) column.autoIncrement = true;
        else column.generated = true;
        continue;
      }
      if (word === 'COLLATE') { cursor += 2; continue; }
      if (word === 'CHARACTER' || word === 'CHARSET') {
        cursor += 1;
        if (isWord(clause[cursor], 'SET')) cursor += 1;
        if (isIdentifier(clause[cursor])) cursor += 1;
        continue;
      }
      if (word === 'COMMENT') {
        const value = clause[cursor + 1];
        if (value?.kind === 'string') column.comment = value.value.replace(/^'|'$/g, '').replace(/''/g, "'");
        cursor += 2; continue;
      }
      if (word === 'CHECK' || word === 'EXCLUDE' || word === 'ASSERTION') {
        addWarning('info', 'CONSTRAINT_NOT_DRAWN', `La restricción ${word} de ${table.name}.${columnName} no se representa en el diagrama.`, line);
        cursor += 1;
        if (clause[cursor]?.kind === 'symbol' && clause[cursor].value === '(') {
          const close = findMatchingParen(clause, cursor);
          cursor = close === -1 ? cursor + 1 : close + 1;
        }
        continue;
      }
      if (word === 'ON') {
        cursor += 1;
        if (isWord(clause[cursor], 'DELETE') || isWord(clause[cursor], 'UPDATE')) cursor += 1;
        if (isWord(clause[cursor], 'SET') || isWord(clause[cursor], 'NO')) cursor += 1;
        if (isIdentifier(clause[cursor])) cursor += 1;
        continue;
      }
      if (['ENABLE', 'DISABLE', 'NOVALIDATE', 'VALIDATE', 'DEFERRABLE', 'INITIALLY', 'VISIBLE', 'INVISIBLE', 'PERSISTED', 'MASKED', 'ENCRYPT'].includes(word)) {
        cursor += 1;
        if (word === 'INITIALLY' && isIdentifier(clause[cursor])) cursor += 1;
        continue;
      }
      addWarning(
        'warning',
        'COLUMN_UNKNOWN_TOKEN',
        `No se reconoce "${token.value}" en la definici\u00f3n de ${table.name}.${columnName}. Revisa si falta una coma o si es una cl\u00e1usula no admitida.`,
        token.line ?? line,
        token.column,
      );
      cursor += 1;
    }
    table.columns.push(column);
    return true;
  };

  const parseTableConstraint = (table: SqlTable, clause: Token[], line?: number): boolean => {
    let cursor = 0;
    let name: string | undefined;
    if (isWord(clause[cursor], 'CONSTRAINT')) {
      const named = readIdentifier(clause, cursor + 1);
      if (named) { name = named.name; cursor = named.next; } else cursor += 1;
    }
    const head = clause[cursor];
    if (!head) return true;
    if (isWord(head, 'PRIMARY') && isWord(clause[cursor + 1], 'KEY')) {
      cursor += 2;
      while (isWord(clause[cursor], 'CLUSTERED') || isWord(clause[cursor], 'NONCLUSTERED')) cursor += 1;
      const list = readColumnList(clause, cursor);
      if (!list || !list.columns.length) {
        addWarning('error', 'PK_PARSE', `No se pudo leer la clave primaria de ${table.name}.`, line, head.column);
        return true;
      }
      table.primaryKey = list.columns;
      for (const columnName of list.columns) {
        const column = table.columns.find((entry) => entry.name.toLowerCase() === columnName.toLowerCase());
        if (column) { column.primaryKey = true; column.nullable = false; }
        else addWarning('warning', 'PK_COLUMN_MISSING', `La PK de ${table.name} referencia la columna ${columnName}, que no existe en la tabla.`, line);
      }
      return true;
    }
    if (isWord(head, 'FOREIGN') && isWord(clause[cursor + 1], 'KEY')) {
      cursor += 2;
      if (isIdentifier(clause[cursor]) && !(clause[cursor]?.kind === 'symbol')) {
        // Some dialects allow an index name between FOREIGN KEY and the column list.
        if (clause[cursor + 1]?.kind === 'symbol' && clause[cursor + 1].value === '(') cursor += 1;
      }
      const list = readColumnList(clause, cursor);
      if (!list) { addWarning('warning', 'FK_PARSE', `No se pudo leer la clave foránea de ${table.name}.`, line); return true; }
      cursor = list.next;
      while (cursor < clause.length && !isWord(clause[cursor], 'REFERENCES')) cursor += 1;
      if (!isWord(clause[cursor], 'REFERENCES')) {
        addWarning('warning', 'FK_PARSE', `La clave foránea de ${table.name} no indica REFERENCES.`, line);
        return true;
      }
      const ref = parseReferences(clause, cursor);
      if (!ref) { addWarning('error', 'FK_PARSE', `No se pudo leer la tabla referenciada en ${table.name}.`, line, head.column); return true; }
      pendingForeignKeys.push({
        tableKey: tableKey(table.schema, table.name),
        name,
        columns: list.columns,
        referencedSchema: ref.schema,
        referencedTable: ref.name,
        referencedColumns: ref.columns,
        line,
      });
      return true;
    }
    if (isWord(head, 'UNIQUE')) {
      cursor += 1;
      if (isWord(clause[cursor], 'KEY') || isWord(clause[cursor], 'INDEX')) cursor += 1;
      let uniqueName = name;
      if (isIdentifier(clause[cursor]) && clause[cursor + 1]?.kind === 'symbol' && clause[cursor + 1].value === '(') {
        uniqueName = clause[cursor].value;
        cursor += 1;
      }
      const list = readColumnList(clause, cursor);
      if (!list) { addWarning('warning', 'UNIQUE_PARSE', `No se pudo leer la restricción UNIQUE de ${table.name}.`, line); return true; }
      addUniqueConstraint(table, list.columns, uniqueName);
      return true;
    }
    if (isWord(head, 'KEY') || isWord(head, 'INDEX')) {
      cursor += 1;
      let indexName: string | undefined;
      if (isIdentifier(clause[cursor]) && clause[cursor + 1]?.kind === 'symbol' && clause[cursor + 1].value === '(') {
        indexName = clause[cursor].value; cursor += 1;
      }
      const list = readColumnList(clause, cursor);
      if (list) table.indexes.push({ name: indexName ?? name, columns: list.columns, unique: false });
      return true;
    }
    if (isWord(head, 'FULLTEXT') || isWord(head, 'SPATIAL')) {
      addWarning('info', 'INDEX_NOT_DRAWN', `El índice ${head.upper} de ${table.name} se guarda sin representación gráfica.`, line);
      return true;
    }
    if (isWord(head, 'CHECK') || isWord(head, 'EXCLUDE') || isWord(head, 'PERIOD')) {
      addWarning('info', 'CONSTRAINT_NOT_DRAWN', `La restricción ${head.upper} de ${table.name} no se representa en el diagrama.`, line);
      return true;
    }
    return false;
  };

  const parseCreateTable = (statement: Token[], createAt: number) => {
    let cursor = createAt + 1;
    const line = statement[0]?.line;
    while (isWord(statement[cursor], 'OR') || isWord(statement[cursor], 'REPLACE')) cursor += 1;
    while (['TEMP', 'TEMPORARY', 'UNLOGGED', 'GLOBAL', 'LOCAL'].some((word) => isWord(statement[cursor], word))) cursor += 1;
    if (isWord(statement[cursor], 'TABLE')) cursor += 1; else return false;
    if (isWord(statement[cursor], 'IF') && isWord(statement[cursor + 1], 'NOT') && isWord(statement[cursor + 2], 'EXISTS')) cursor += 3;
    const qualified = readQualifiedName(statement, cursor);
    if (!qualified) {
      addWarning('error', 'TABLE_PARSE', 'No se pudo leer el nombre de la tabla en CREATE TABLE.', line, statement[0]?.column);
      return true;
    }
    const { schema, name } = resolveTableParts(qualified.parts);
    cursor = qualified.next;
    if (statement[cursor]?.kind === 'symbol' && statement[cursor].value === '(' && statement[cursor - 1] && isWord(statement[cursor - 1], 'AS')) {
      addWarning('warning', 'CREATE_TABLE_AS', `CREATE TABLE ${name} AS SELECT no se analiza; define columnas explícitas para verla en el diagrama.`, line);
      return true;
    }
    if (isWord(statement[cursor], 'AS')) {
      addWarning('warning', 'CREATE_TABLE_AS', `CREATE TABLE ${name} AS SELECT no se analiza; define columnas explícitas para verla en el diagrama.`, line);
      return true;
    }
    if (isWord(statement[cursor], 'LIKE')) {
      addWarning('warning', 'CREATE_TABLE_LIKE', `CREATE TABLE ${name} LIKE ... no se expande automáticamente.`, line);
      return true;
    }
    if (statement[cursor]?.kind !== 'symbol' || statement[cursor].value !== '(') {
      addWarning('error', 'TABLE_PARSE', `CREATE TABLE ${name} necesita columnas entre paréntesis, por ejemplo (id INT).`, statement[cursor]?.line ?? line,statement[cursor]?.column);
      return true;
    }
    const close = findMatchingParen(statement, cursor);
    if (close === -1) {
      addWarning('error', 'TABLE_PARSE', `Falta cerrar el paréntesis de CREATE TABLE ${name}. Añade ) antes del punto y coma.`, statement[cursor].line, statement[cursor].column);
      return true;
    }
    const key = tableKey(schema, name);
    if (tableByKey.has(key)) {
      addWarning('warning', 'TABLE_DUPLICATED', `La tabla ${schema}.${name} está definida más de una vez; se conserva la primera definición.`, line);
      return true;
    }
    const table: SqlTable = {
      id: key,
      schema,
      name,
      columns: [],
      primaryKey: [],
      uniqueConstraints: [],
      indexes: [],
    };
    const body = statement.slice(cursor + 1, close);
    if (!body.length) addWarning('warning','EMPTY_TABLE',`La tabla ${name} no tiene columnas para mostrar.`, statement[close].line, statement[close].column);
    const extra = statement[close+1];
    if (extra?.kind === 'symbol' && extra.value === ')') addWarning('error','EXTRA_CLOSE',`Elimina el paréntesis adicional de ${name}.`,extra.line,extra.column);
    body.forEach((t,i) => {
      if (t.kind === 'symbol' && t.value === ',' && (!i || i === body.length-1 || body[i-1].value === ',')) {
        addWarning('error','EXTRA_COMMA',`Elimina la coma sobrante en ${name} o completa la definición.`,t.line,t.column);
      }
    });
    const clauses = splitTopLevel(body);
    for (const clause of clauses) {
      if (!clause.length) continue;
      const clauseLine = clause[0].line;
      const head = clause[0];
      const afterName = isWord(head, 'CONSTRAINT') ? clause[2] : clause[0];
      const looksLikeTableConstraint = isWord(head, 'CONSTRAINT')
        || isWord(head, 'PRIMARY') || isWord(head, 'FOREIGN') || isWord(head, 'UNIQUE')
        || isWord(head, 'CHECK') || isWord(head, 'EXCLUDE') || isWord(head, 'KEY')
        || isWord(head, 'INDEX') || isWord(head, 'FULLTEXT') || isWord(head, 'SPATIAL')
        || (isWord(head, 'CONSTRAINT') && afterName && TABLE_CONSTRAINT_START.has(head.upper));
      if (looksLikeTableConstraint) {
        const handled = parseTableConstraint(table, clause, clauseLine);
        if (!handled) parseColumnClause(table, clause, clauseLine);
      } else {
        parseColumnClause(table, clause, clauseLine);
      }
    }
    // A table-level FK may precede the column it references only in the same
    // table; column references were parsed inline. Table-level constraints are
    // resolved after every table exists.
    const tail = statement.slice(close + 1);
    if (tail.some((token) => isWord(token, 'AS'))) {
      addWarning('warning', 'CREATE_TABLE_AS', `CREATE TABLE ${name} AS ... no se analiza por completo.`, line);
    }
    if (tail.some((token) => isWord(token, 'PARTITION'))) {
      addWarning('info', 'PARTITION_IGNORED', `La cláusula PARTITION de ${name} se ignora en el diagrama.`, line);
    }
    tables.push(table);
    tableByKey.set(key, table);
    return true;
  };

  const parseCreateIndex = (statement: Token[], createAt: number) => {
    let cursor = createAt + 1;
    const line = statement[0]?.line;
    let unique = false;
    if (isWord(statement[cursor], 'UNIQUE')) { unique = true; cursor += 1; }
    if (!isWord(statement[cursor], 'INDEX')) return false;
    cursor += 1;
    if (isWord(statement[cursor], 'CONCURRENTLY')) cursor += 1;
    if (isWord(statement[cursor], 'IF') && isWord(statement[cursor + 1], 'NOT') && isWord(statement[cursor + 2], 'EXISTS')) cursor += 3;
    const indexName = readIdentifier(statement, cursor);
    if (indexName) cursor = indexName.next;
    if (!isWord(statement[cursor], 'ON')) return true;
    cursor += 1;
    const qualified = readQualifiedName(statement, cursor);
    if (!qualified) return true;
    cursor = qualified.next;
    if (isWord(statement[cursor], 'USING')) cursor += 2;
    const list = readColumnList(statement, cursor);
    if (!list) return true;
    const { schema, name } = resolveTableParts(qualified.parts);
    const table = tableByKey.get(tableKey(schema, name));
    if (!table) {
      addWarning('warning', 'INDEX_TABLE_MISSING', `El índice ${indexName?.name ?? '(sin nombre)'} referencia la tabla ${schema}.${name}, que no existe.`, line);
      return true;
    }
    table.indexes.push({ name: indexName?.name, columns: list.columns, unique });
    if (unique) addUniqueConstraint(table, list.columns, indexName?.name);
    return true;
  };

  const parseAlterTable = (statement: Token[], alterAt: number) => {
    let cursor = alterAt + 1;
    const line = statement[0]?.line;
    if (!isWord(statement[cursor], 'TABLE')) return false;
    cursor += 1;
    if (isWord(statement[cursor], 'IF') && isWord(statement[cursor + 1], 'EXISTS')) cursor += 2;
    if (isWord(statement[cursor], 'ONLY')) cursor += 1;
    const qualified = readQualifiedName(statement, cursor);
    if (!qualified) return true;
    cursor = qualified.next;
    const { schema, name } = resolveTableParts(qualified.parts);
    const table = tableByKey.get(tableKey(schema, name));
    if (!table) {
      addWarning('warning', 'ALTER_TABLE_MISSING', `ALTER TABLE referencia ${schema}.${name}, que no está definida.`, line);
      return true;
    }
    // Split multiple actions at top level.
    const rest = statement.slice(cursor);
    const actions = splitTopLevel(rest);
    for (const action of actions) {
      let index = 0;
      while (index < action.length && (isWord(action[index], 'WITH') || isWord(action[index], 'NOCHECK') || isWord(action[index], 'CHECK'))) index += 1;
      if (isWord(action[index], 'ADD')) {
        index += 1;
        const clause = action.slice(index);
        // ADD COLUMN is supported by SQLite/MySQL/Postgres; other constraints use parseTableConstraint.
        if (isWord(clause[0], 'COLUMN') || (!isWord(clause[0], 'CONSTRAINT') && !isWord(clause[0], 'PRIMARY') && !isWord(clause[0], 'FOREIGN') && !isWord(clause[0], 'UNIQUE') && clause.length > 2 && isIdentifier(clause[0]) && clause[1] && !isWord(clause[1], 'PRIMARY'))) {
          const columnStart = isWord(clause[0], 'COLUMN') ? 1 : 0;
          const columnClause = clause.slice(columnStart);
          const handled = parseColumnClause(table, columnClause, action[0]?.line);
          if (!handled) addWarning('warning', 'ALTER_PARSE', `No se pudo interpretar una acción de ALTER TABLE ${name}.`, line);
        } else {
          const handled = parseTableConstraint(table, clause, action[0]?.line);
          if (!handled) {
            addWarning('warning', 'ALTER_UNSUPPORTED', `La acción ALTER TABLE ${name} ${formatTokens(action, false)} no se admite en el diagrama.`, line);
          }
        }
      } else {
        addWarning('warning', 'ALTER_UNSUPPORTED', `La acción ALTER TABLE ${formatTokens(action, false)} sobre ${name} no modifica el diagrama.`, action[0]?.line ?? line);
      }
    }
    return true;
  };

  const parseComment = (statement: Token[], commentAt: number) => {
    if (!isWord(statement[commentAt + 1], 'ON')) return false;
    let cursor = commentAt + 2;
    if (isWord(statement[cursor], 'TABLE')) {
      cursor += 1;
      const qualified = readQualifiedName(statement, cursor);
      if (!qualified) return true;
      cursor = qualified.next;
      if (!isWord(statement[cursor], 'IS')) return true;
      const value = statement[cursor + 1];
      if (value?.kind === 'string') {
        const { schema, name } = resolveTableParts(qualified.parts);
        comments.push({ schema, table: name, text: value.value.replace(/^'|'$/g, '').replace(/''/g, "'") });
      }
      return true;
    }
    if (isWord(statement[cursor], 'COLUMN')) {
      cursor += 1;
      const parts: string[] = [];
      while (isIdentifier(statement[cursor])) {
        parts.push(statement[cursor].value);
        cursor += 1;
        if (statement[cursor]?.kind === 'symbol' && statement[cursor].value === '.') { cursor += 1; continue; }
        break;
      }
      // Support schema.table.column (3 parts) by re-reading dots.
      while (statement[cursor]?.kind === 'symbol' && statement[cursor].value === '.' && isIdentifier(statement[cursor + 1])) {
        parts.push(statement[cursor + 1].value); cursor += 2;
      }
      if (!isWord(statement[cursor], 'IS') || parts.length < 2) return true;
      const value = statement[cursor + 1];
      if (value?.kind === 'string') {
        const column = parts[parts.length - 1];
        const tableParts = parts.slice(0, -1);
        const { schema, name } = resolveTableParts(tableParts);
        comments.push({ schema, table: name, column, text: value.value.replace(/^'|'$/g, '').replace(/''/g, "'") });
      }
      return true;
    }
    return true;
  };

  for (const statement of statements) {
    const first = statement[0];
    if (!first) continue;
    const line = first.line;
    if (isWord(first, 'CREATE') || isWord(first, 'REPLACE')) {
      let cursor = 0;
      if (isWord(statement[cursor], 'CREATE') || isWord(statement[cursor], 'REPLACE')) cursor += 1;
      let matched = false;
      // Look past OR REPLACE / TEMP modifiers for the object keyword.
      let probe = cursor;
      if (isWord(statement[probe], 'OR') && isWord(statement[probe + 1], 'REPLACE')) probe += 2;
      while (['TEMP', 'TEMPORARY', 'UNLOGGED', 'GLOBAL', 'LOCAL', 'UNIQUE'].some((word) => isWord(statement[probe], word))) probe += 1;
      const objectWord = statement[probe]?.upper ?? '';
      if (objectWord === 'TABLE') { parseCreateTable(statement, cursor - 1 >= 0 && isWord(statement[0], 'CREATE') ? 0 : 0); matched = true; }
      else if (objectWord === 'INDEX') { parseCreateIndex(statement, 0); matched = true; }
      else if (UNSUPPORTED_CREATE.has(objectWord) || (objectWord === 'MATERIALIZED' && isWord(statement[probe + 1], 'VIEW'))) {
        addWarning('info', 'STATEMENT_IGNORED', `CREATE ${objectWord} no se representa en el diagrama relacional; se ignora esta sentencia.`, line);
        matched = true;
      } else if (objectWord === 'SCHEMA' || objectWord === 'DATABASE') {
        if (dialect === 'mysql' || dialect === 'sqlserver') {
          let nameCursor = probe + 1;
          if (isWord(statement[nameCursor], 'IF') && isWord(statement[nameCursor + 1], 'NOT') && isWord(statement[nameCursor + 2], 'EXISTS')) nameCursor += 3;
          const named = readIdentifier(statement, nameCursor);
          if (named && (isWord(statement[probe], 'DATABASE') || dialect === 'sqlserver')) defaultSchema = named.name;
        }
        matched = true;
      }
      if (!matched) {
        addWarning('info', 'STATEMENT_IGNORED', `La sentencia CREATE ${objectWord || ''} no es compatible y se ignora.`, line);
      }
      continue;
    }
    if (isWord(first, 'ALTER')) {
      if (isWord(statement[1], 'TABLE')) parseAlterTable(statement, 0);
      else if (isWord(statement[1], 'SESSION') || isWord(statement[1], 'SCHEMA')) {
        const schemaIndex = statement.findIndex((token) => token.kind === 'word' && token.upper === 'CURRENT_SCHEMA') >= 0
          ? statement.findIndex((token) => token.kind === 'word' && token.upper === 'CURRENT_SCHEMA')
          : statement.findIndex((token) => token.kind === 'word' && token.upper === 'SCHEMA');
        if (schemaIndex >= 0) {
          const named = readIdentifier(statement, schemaIndex + 1)
            ?? (statement[schemaIndex + 1]?.value === '=' ? readIdentifier(statement, schemaIndex + 2) : null);
          if (named) defaultSchema = named.name;
        }
      } else addWarning('info', 'STATEMENT_IGNORED', `La sentencia ALTER ${statement[1]?.upper ?? ''} se ignora.`, line);
      continue;
    }
    if (isWord(first, 'COMMENT')) { parseComment(statement, 0); continue; }
    if (isWord(first, 'USE')) {
      const named = readIdentifier(statement, 1);
      if (named) defaultSchema = named.name;
      continue;
    }
    if (isWord(first, 'SET')) {
      // PostgreSQL SET search_path TO schema; Oracle ALTER SESSION is separate.
      let cursor = 1;
      while (cursor < statement.length && !isWord(statement[cursor], 'TO') && statement[cursor].value !== '=') cursor += 1;
      if (cursor < statement.length) {
        const named = readIdentifier(statement, cursor + 1);
        if (named) defaultSchema = named.name;
      }
      continue;
    }
    if (isWord(first, 'DROP')) {
      if (isWord(statement[1], 'TABLE')) addWarning('info', 'DROP_NOT_APPLIED', 'DROP TABLE se ignora: el diagrama conserva las tablas creadas en el script.', line);
      continue;
    }
    if (['INSERT', 'UPDATE', 'DELETE', 'SELECT', 'MERGE', 'GRANT', 'REVOKE', 'BEGIN', 'COMMIT', 'ROLLBACK', 'PRAGMA', 'VACUUM', 'ANALYZE', 'TRUNCATE'].includes(first.upper)) {
      continue;
    }
    if (first.kind === 'word') {
      addWarning('info', 'STATEMENT_IGNORED', `La sentencia ${first.upper} no es DDL relacional admitida; se ignora.`, line);
    }
  }

  // Resolve comments.
  for (const comment of comments) {
    const table = tableByKey.get(tableKey(normalizeSchema(comment.schema), comment.table));
    if (!table) continue;
    if (!comment.column) { table.comment = comment.text; continue; }
    const column = table.columns.find((entry) => entry.name.toLowerCase() === comment.column!.toLowerCase());
    if (column) column.comment = comment.text;
  }

  // Resolve pending foreign keys.
  const tablesByName = new Map<string, SqlTable[]>();
  for (const table of tables) {
    const list = tablesByName.get(table.name.toLowerCase()) ?? [];
    list.push(table);
    tablesByName.set(table.name.toLowerCase(), list);
  }
  const resolveTarget = (schema: string | undefined, name: string): SqlTable | undefined => {
    if (schema) {
      const exact = tableByKey.get(tableKey(schema, name));
      if (exact) return exact;
      const byName = tablesByName.get(name.toLowerCase()) ?? [];
      return byName.length === 1 ? byName[0] : undefined;
    }
    const defaultMatch = tableByKey.get(tableKey(defaultSchema, name));
    if (defaultMatch) return defaultMatch;
    const candidates = tablesByName.get(name.toLowerCase()) ?? [];
    return candidates.length === 1 ? candidates[0] : undefined;
  };

  const relationships: SqlRelationship[] = [];
  const relationshipIds = new Map<string, number>();
  for (const pending of pendingForeignKeys) {
    const sourceTable = tableByKey.get(pending.tableKey);
    if (!sourceTable) continue;
    const targetTable = resolveTarget(pending.referencedSchema, pending.referencedTable);
    if (!targetTable) {
      addWarning(
        'warning',
        'FK_TABLE_MISSING',
        `La FK ${pending.name ? `${pending.name} ` : ''}de ${sourceTable.name} referencia ${pending.referencedSchema ? `${pending.referencedSchema}.` : ''}${pending.referencedTable}, que no existe en el script.`,
        pending.line,
      );
      continue;
    }
    let referencedColumns = pending.referencedColumns;
    if (!referencedColumns.length) {
      if (targetTable.primaryKey.length) referencedColumns = [...targetTable.primaryKey];
      else {
        addWarning('warning', 'FK_TARGET_COLUMNS', `La FK de ${sourceTable.name} hacia ${targetTable.name} no indica columnas y la tabla destino no tiene PK.`, pending.line);
        continue;
      }
    }
    const before = warnings.length;
    if (pending.columns.length !== referencedColumns.length) {
      addWarning('warning', 'FK_ARITY', `La FK de ${sourceTable.name} (${pending.columns.join(', ')}) y ${targetTable.name} (${referencedColumns.join(', ')}) tienen distinta cantidad de columnas.`, pending.line);
    }
    for (const columnName of pending.columns) {
      if (!sourceTable.columns.some((column) => column.name.toLowerCase() === columnName.toLowerCase())) {
        addWarning('warning', 'FK_SOURCE_COLUMN', `La FK de ${sourceTable.name} referencia la columna local ${columnName}, que no existe.`, pending.line);
      }
    }
    for (const columnName of referencedColumns) {
      if (!targetTable.columns.some((column) => column.name.toLowerCase() === columnName.toLowerCase())) {
        addWarning('warning', 'FK_TARGET_COLUMN', `La FK hacia ${targetTable.name} referencia la columna ${columnName}, que no existe.`, pending.line);
      }
    }
    if (warnings.length !== before) continue;
    const baseId = `fk:${sourceTable.id}:${pending.columns.map((name) => name.toLowerCase()).join(',')}->${targetTable.id}:${referencedColumns.map((name) => name.toLowerCase()).join(',')}`;
    const seen = relationshipIds.get(baseId) ?? 0;
    relationshipIds.set(baseId, seen + 1);
    const id = seen === 0 ? baseId : `${baseId}#${seen + 1}`;
    relationships.push({
      id,
      name: pending.name,
      schema: sourceTable.schema,
      table: sourceTable.name,
      columns: pending.columns,
      referencedSchema: targetTable.schema,
      referencedTable: targetTable.name,
      referencedColumns,
      cardinality: '1:N',
    });
  }

  const columnCount = tables.reduce((total, table) => total + table.columns.length, 0);
  const warningCount = warnings.length;
  return {
    dialect,
    tables,
    relationships,
    warnings,
    stats: {
      tables: tables.length,
      columns: columnCount,
      relationships: relationships.length,
      warnings: warningCount,
    },
  };
}

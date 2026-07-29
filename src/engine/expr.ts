/**
 * A small, safe expression language for pricing formulas.
 *
 * Supports: + - * / % ^  (arithmetic, ^ is exponent, right-assoc)
 *           == != < > <= >=            (comparison)
 *           && || !                    (logical)
 *           ?:                         (ternary)
 *           ( ... )                    (grouping)
 *           identifiers                (variables from the evaluation scope)
 *           "strings" and numbers and true/false
 *           function calls: fn(a, b, ...)
 *
 * Deliberately does NOT use eval() or new Function() — everything is a hand
 * rolled tokenizer + recursive-descent (Pratt) parser + tree-walking
 * evaluator, so a malicious or malformed formula can only ever throw an
 * ExprError, never execute arbitrary JS.
 */

export class ExprError extends Error {}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

type TokenType =
  | "num"
  | "str"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "comma"
  | "question"
  | "colon"
  | "eof";

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

const MULTI_CHAR_OPS = ["==", "!=", "<=", ">=", "&&", "||"];
const SINGLE_CHAR_OPS = ["+", "-", "*", "/", "%", "^", "<", ">", "!"];

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];

    if (/\s/.test(c)) {
      i++;
      continue;
    }

    if (c === "(") {
      tokens.push({ type: "lparen", value: c, pos: i });
      i++;
      continue;
    }
    if (c === ")") {
      tokens.push({ type: "rparen", value: c, pos: i });
      i++;
      continue;
    }
    if (c === ",") {
      tokens.push({ type: "comma", value: c, pos: i });
      i++;
      continue;
    }
    if (c === "?") {
      tokens.push({ type: "question", value: c, pos: i });
      i++;
      continue;
    }
    if (c === ":") {
      tokens.push({ type: "colon", value: c, pos: i });
      i++;
      continue;
    }

    // string literal
    if (c === '"' || c === "'") {
      const quote = c;
      let j = i + 1;
      let out = "";
      while (j < src.length && src[j] !== quote) {
        out += src[j];
        j++;
      }
      if (j >= src.length) throw new ExprError(`Unterminated string at position ${i}`);
      tokens.push({ type: "str", value: out, pos: i });
      i = j + 1;
      continue;
    }

    // number literal
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      tokens.push({ type: "num", value: src.slice(i, j), pos: i });
      i = j;
      continue;
    }

    // identifier / keyword
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      tokens.push({ type: "ident", value: src.slice(i, j), pos: i });
      i = j;
      continue;
    }

    // multi-char operators
    const two = src.slice(i, i + 2);
    if (MULTI_CHAR_OPS.includes(two)) {
      tokens.push({ type: "op", value: two, pos: i });
      i += 2;
      continue;
    }

    if (SINGLE_CHAR_OPS.includes(c)) {
      tokens.push({ type: "op", value: c, pos: i });
      i++;
      continue;
    }

    throw new ExprError(`Unexpected character "${c}" at position ${i}`);
  }
  tokens.push({ type: "eof", value: "", pos: src.length });
  return tokens;
}

// ---------------------------------------------------------------------------
// AST
// ---------------------------------------------------------------------------

type Node =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "bool"; value: boolean }
  | { kind: "ident"; name: string }
  | { kind: "unary"; op: string; arg: Node }
  | { kind: "binary"; op: string; left: Node; right: Node }
  | { kind: "ternary"; cond: Node; then: Node; else: Node }
  | { kind: "call"; name: string; args: Node[] };

// Precedence table (higher binds tighter)
const PRECEDENCE: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "<": 4,
  ">": 4,
  "<=": 4,
  ">=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
  "%": 6,
  "^": 7,
};
const RIGHT_ASSOC = new Set(["^"]);

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }
  private next(): Token {
    return this.tokens[this.pos++];
  }
  private expect(type: TokenType, what: string): Token {
    const t = this.peek();
    if (t.type !== type) throw new ExprError(`Expected ${what} at position ${t.pos}, got "${t.value || t.type}"`);
    return this.next();
  }

  parse(): Node {
    const node = this.parseTernary();
    this.expect("eof", "end of expression");
    return node;
  }

  private parseTernary(): Node {
    const cond = this.parseBinary(0);
    if (this.peek().type === "question") {
      this.next();
      const then = this.parseTernary();
      this.expect("colon", '":"');
      const elseNode = this.parseTernary();
      return { kind: "ternary", cond, then, else: elseNode };
    }
    return cond;
  }

  private parseBinary(minPrec: number): Node {
    let left = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (t.type !== "op" || !(t.value in PRECEDENCE)) break;
      const prec = PRECEDENCE[t.value];
      if (prec < minPrec) break;
      this.next();
      const nextMin = RIGHT_ASSOC.has(t.value) ? prec : prec + 1;
      const right = this.parseBinary(nextMin);
      left = { kind: "binary", op: t.value, left, right };
    }
    return left;
  }

  private parseUnary(): Node {
    const t = this.peek();
    if (t.type === "op" && (t.value === "-" || t.value === "!")) {
      this.next();
      return { kind: "unary", op: t.value, arg: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Node {
    const t = this.peek();

    if (t.type === "num") {
      this.next();
      return { kind: "num", value: parseFloat(t.value) };
    }
    if (t.type === "str") {
      this.next();
      return { kind: "str", value: t.value };
    }
    if (t.type === "lparen") {
      this.next();
      const inner = this.parseTernary();
      this.expect("rparen", '")"');
      return inner;
    }
    if (t.type === "ident") {
      this.next();
      if (t.value === "true") return { kind: "bool", value: true };
      if (t.value === "false") return { kind: "bool", value: false };
      // function call?
      if (this.peek().type === "lparen") {
        this.next();
        const args: Node[] = [];
        if (this.peek().type !== "rparen") {
          args.push(this.parseTernary());
          while (this.peek().type === "comma") {
            this.next();
            args.push(this.parseTernary());
          }
        }
        this.expect("rparen", '")"');
        return { kind: "call", name: t.value, args };
      }
      return { kind: "ident", name: t.value };
    }

    throw new ExprError(`Unexpected token "${t.value || t.type}" at position ${t.pos}`);
  }
}

export function parseExpr(src: string): Node {
  return new Parser(tokenize(src)).parse();
}

// ---------------------------------------------------------------------------
// Evaluator
// ---------------------------------------------------------------------------

export type ExprValue = number | string | boolean;
export type Scope = Record<string, ExprValue>;
export type FnTable = Record<string, (...args: ExprValue[]) => ExprValue>;

const DEFAULT_FNS: FnTable = {
  min: (...a) => Math.min(...(a as number[])),
  max: (...a) => Math.max(...(a as number[])),
  round: (x, digits = 0) => {
    const f = Math.pow(10, Number(digits));
    return Math.round(Number(x) * f) / f;
  },
  floor: (x) => Math.floor(Number(x)),
  ceil: (x) => Math.ceil(Number(x)),
  abs: (x) => Math.abs(Number(x)),
  clamp: (x, lo, hi) => Math.min(Math.max(Number(x), Number(lo)), Number(hi)),
};

function toNum(v: ExprValue, ctx: string): number {
  const n = typeof v === "number" ? v : Number(v);
  if (Number.isNaN(n)) throw new ExprError(`Expected a number in ${ctx}, got "${v}"`);
  return n;
}
function toBool(v: ExprValue): boolean {
  return typeof v === "boolean" ? v : Boolean(v);
}

function evalNode(node: Node, scope: Scope, fns: FnTable): ExprValue {
  switch (node.kind) {
    case "num":
      return node.value;
    case "str":
      return node.value;
    case "bool":
      return node.value;
    case "ident": {
      if (!(node.name in scope)) {
        throw new ExprError(`Unknown variable "${node.name}"`);
      }
      return scope[node.name];
    }
    case "unary": {
      const v = evalNode(node.arg, scope, fns);
      if (node.op === "-") return -toNum(v, "unary -");
      if (node.op === "!") return !toBool(v);
      throw new ExprError(`Unknown unary operator "${node.op}"`);
    }
    case "binary": {
      const { op } = node;
      // short-circuit logical ops
      if (op === "&&") return toBool(evalNode(node.left, scope, fns)) && toBool(evalNode(node.right, scope, fns));
      if (op === "||") return toBool(evalNode(node.left, scope, fns)) || toBool(evalNode(node.right, scope, fns));

      const l = evalNode(node.left, scope, fns);
      const r = evalNode(node.right, scope, fns);
      switch (op) {
        case "+":
          // allow string concatenation only when both are strings; otherwise numeric add
          if (typeof l === "string" && typeof r === "string") return l + r;
          return toNum(l, "+") + toNum(r, "+");
        case "-":
          return toNum(l, "-") - toNum(r, "-");
        case "*":
          return toNum(l, "*") * toNum(r, "*");
        case "/": {
          const rn = toNum(r, "/");
          if (rn === 0) throw new ExprError("Division by zero");
          return toNum(l, "/") / rn;
        }
        case "%":
          return toNum(l, "%") % toNum(r, "%");
        case "^":
          return Math.pow(toNum(l, "^"), toNum(r, "^"));
        case "==":
          return l === r;
        case "!=":
          return l !== r;
        case "<":
          return toNum(l, "<") < toNum(r, "<");
        case ">":
          return toNum(l, ">") > toNum(r, ">");
        case "<=":
          return toNum(l, "<=") <= toNum(r, "<=");
        case ">=":
          return toNum(l, ">=") >= toNum(r, ">=");
        default:
          throw new ExprError(`Unknown operator "${op}"`);
      }
    }
    case "ternary":
      return toBool(evalNode(node.cond, scope, fns)) ? evalNode(node.then, scope, fns) : evalNode(node.else, scope, fns);
    case "call": {
      const fn = fns[node.name];
      if (!fn) throw new ExprError(`Unknown function "${node.name}"`);
      const args = node.args.map((a) => evalNode(a, scope, fns));
      return fn(...args);
    }
  }
}

/**
 * Evaluate a formula string against a scope of variables and (optionally)
 * extra/override functions. Throws ExprError on any problem — callers should
 * catch this and surface it per-service rather than letting one bad formula
 * crash the whole estimate.
 */
export function evaluateExpr(src: string, scope: Scope, extraFns: FnTable = {}): ExprValue {
  const ast = parseExpr(src);
  return evalNode(ast, scope, { ...DEFAULT_FNS, ...extraFns });
}

/** Convenience: evaluate and coerce to number, throwing a clear error if it isn't one. */
export function evaluateNumeric(src: string, scope: Scope, extraFns: FnTable = {}): number {
  const v = evaluateExpr(src, scope, extraFns);
  return toNum(v, `formula "${src}"`);
}

/** Statically scan a formula for identifiers referenced (used for building variable-picker UIs). */
export function extractIdentifiers(src: string): string[] {
  try {
    const tokens = tokenize(src);
    const names = new Set<string>();
    for (const t of tokens) {
      if (t.type === "ident" && t.value !== "true" && t.value !== "false") names.add(t.value);
    }
    return Array.from(names);
  } catch {
    return [];
  }
}

/** Statically scan a formula for svc("id") references, used for dependency inference. */
export function extractServiceRefs(src: string): string[] {
  const ids = new Set<string>();
  const re = /svc\(\s*["']([^"']+)["']\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) ids.add(m[1]);
  return Array.from(ids);
}

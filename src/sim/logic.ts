// Boolean expressions over entity ids: "a & (b | !c)". Parsed once.
export type Signals = (id: string) => boolean;
export type Compiled = (s: Signals) => boolean;

export function compile(expr: string | undefined, known?: Set<string>): Compiled {
  if (expr === undefined || expr.trim() === '') return () => true;
  const tok = expr.match(/[A-Za-z_]\w*|[()&|!]/g) ?? []; let i = 0;
  if (tok.join('') !== expr.replace(/\s+/g, '').replace(/&&/g, '&').replace(/\|\|/g, '|') && !/&&|\|\|/.test(expr)) throw new Error(`bad expression "${expr}"`);
  const t = tok.filter((x, k) => !((x === '&' || x === '|') && tok[k - 1] === x));
  const or = (): Compiled => { let a = and(); while (t[i] === '|') { i++; const l = a, r = and(); a = (s) => l(s) || r(s); } return a; };
  const and = (): Compiled => { let a = un(); while (t[i] === '&') { i++; const l = a, r = un(); a = (s) => l(s) && r(s); } return a; };
  const un = (): Compiled => {
    const x = t[i++];
    if (x === '!') { const f = un(); return (s) => !f(s); }
    if (x === '(') { const f = or(); if (t[i++] !== ')') throw new Error(`missing ) in "${expr}"`); return f; }
    if (!x || !/^\w+$/.test(x)) throw new Error(`bad expression "${expr}"`);
    if (x === 'true') return () => true; if (x === 'false') return () => false;
    if (known && !known.has(x)) throw new Error(`unknown id "${x}" in "${expr}"`);
    return (s) => s(x);
  };
  const f = or(); if (i !== t.length) throw new Error(`bad expression "${expr}"`);
  return f;
}

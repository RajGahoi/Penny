/** A minimal Sankey: total income flows to spending categories and to what is left. */
interface SankeyNode {
  name: string;
}
interface SankeyLink {
  source: number;
  target: number;
  value: number;
}
export interface SankeyData {
  nodes: SankeyNode[];
  links: SankeyLink[];
}

export function cashFlowSankey(
  income: number,
  categories: { name: string; amount: number }[],
  minimum = 1,
): SankeyData {
  const spent = categories.filter((category) => category.amount >= minimum);
  const totalOut = spent.reduce((sum, category) => sum + category.amount, 0);
  const saved = Math.round((income - totalOut) * 100) / 100;
  const nodes: SankeyNode[] = [
    { name: "income" },
    ...spent.map((category) => ({ name: category.name })),
    ...(saved >= minimum ? [{ name: "saved" }] : []),
  ];
  const links: SankeyLink[] = spent.map((category, index) => ({
    source: 0,
    target: index + 1,
    value: Math.round(category.amount * 100) / 100,
  }));
  if (saved >= minimum) links.push({ source: 0, target: nodes.length - 1, value: saved });
  return { nodes, links };
}

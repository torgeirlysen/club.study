import type { PaperStatus } from "@/features/schedule/api";

export type FeedDensity = "comfortable" | "compact";
export type PastPaperFilter = "all" | "read" | "missed";
export type FeedView = "active" | "all" | "recorded" | "clubs";
export type PastPaperState = Exclude<PastPaperFilter, "all">;

export function normalizeFeedSearch(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function getPastPaperState(
  status: PaperStatus | null,
): PastPaperState {
  return status === "read" ? "read" : "missed";
}

/** arXiv's math subjects. */
export const mathSubjects: Record<string, string> = {
  "math.AC": "Commutative Algebra",
  "math.AG": "Algebraic Geometry",
  "math.AP": "Analysis of PDEs",
  "math.AT": "Algebraic Topology",
  "math.CA": "Classical Analysis and ODEs",
  "math.CO": "Combinatorics",
  "math.CT": "Category Theory",
  "math.CV": "Complex Variables",
  "math.DG": "Differential Geometry",
  "math.DS": "Dynamical Systems",
  "math.FA": "Functional Analysis",
  "math.GM": "General Mathematics",
  "math.GN": "General Topology",
  "math.GR": "Group Theory",
  "math.GT": "Geometric Topology",
  "math.HO": "History and Overview",
  "math.KT": "K-Theory and Homology",
  "math.LO": "Logic",
  "math.MG": "Metric Geometry",
  "math.MP": "Mathematical Physics",
  "math.NA": "Numerical Analysis",
  "math.NT": "Number Theory",
  "math.OA": "Operator Algebras",
  "math.OC": "Optimization and Control",
  "math.PR": "Probability",
  "math.QA": "Quantum Algebra",
  "math.RA": "Rings and Algebras",
  "math.RT": "Representation Theory",
  "math.SG": "Symplectic Geometry",
  "math.SP": "Spectral Theory",
  "math.ST": "Statistics Theory",
};

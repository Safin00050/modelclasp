export type DeploymentContext =
  | "commercial"
  | "agent"
  | "finance"
  | "research";

export type Clearance = "PASS" | "REVIEW" | "RESTRICTED";

export type LicenseKind = "permissive" | "community" | "restricted" | "unknown";

export interface PillarScore {
  id: "integrity" | "license" | "access" | "adoption";
  label: string;
  score: number;
  max: number;
  note: string;
}

export interface ProvenanceScore {
  total: number;
  grade: string;
  pillars: PillarScore[];
}

export interface ComplianceResult {
  context: DeploymentContext;
  contextLabel: string;
  minDownloads: number;
  clearance: Clearance;
  rationale: string;
}

export interface ModelSnapshot {
  modelId: string;
  displayName: string;
  organization: string;
  organizationLabel: string;
  commitSha: string;
  downloads: number;
  likes: number;
  gated: boolean | string;
  gatedLabel: string;
  visibility: string;
  licenseId: string;
  licenseLabel: string;
  licenseKind: LicenseKind;
  library: string;
  libraryLabel: string;
  pipeline: string;
  pipelineLabel: string;
  safetensors: boolean;
  parameterCount: number | null;
  parameterLabel: string;
  lastModified: string;
  lastModifiedLabel: string;
  sourceUrl: string;
  fetchedAt: string;
}

export interface PrimusAttestationRecord {
  recipient: string;
  timestamp: number;
  data: string;
  signatures: string[];
  attestors: { attestorAddr: string; url: string }[];
  requestUrl: string;
  requestMethod: string;
  request: {
    url: string;
    header: string;
    method: string;
    body: string;
  };
  reponseResolve: {
    keyName: string;
    parseType: string;
    parsePath: string;
  }[];
  attConditions: string;
  additionParams: string;
}

export interface SourceProofRecord {
  sourceLabel: string;
  url: string;
  fetchedAt: string;
  httpStatus: number;
  responseSha256: string;
  mode: "live" | "preview";
  primusVerified: boolean;
  attestation?: PrimusAttestationRecord;
}

export interface ModelclaspReceiptPayload {
  id: string;
  version: "1.0";
  mode: "live" | "preview";
  attestationModeLabel: string;
  issuedAt: string;
  issuedAtLabel: string;
  model: ModelSnapshot;
  score: ProvenanceScore;
  compliance: ComplianceResult;
  source: SourceProofRecord;
  dossierKind?: DossierKind;
  dossierKindLabel?: string;
  manifest?: ModelManifest;
  counterpart?: ModelSnapshot;
  counterpartManifest?: ModelManifest;
  counterpartSource?: SourceProofRecord;
  verdict?: ComparisonVerdict;
}

export interface SignedModelclaspReceipt {
  payload: ModelclaspReceiptPayload;
  payloadSha256: string;
  hmacSignature: string;
}

export interface LedgerEntry {
  id: string;
  displayName: string;
  organizationLabel: string;
  score: number;
  clearance: Clearance;
  licenseLabel: string;
  issuedAtLabel: string;
  modeLabel: string;
}

export type ManifestCategory = "weights" | "configs" | "docs" | "other";

export interface ManifestFile {
  path: string;
  size: number;
  category: ManifestCategory;
  oid: string;
}

export interface CategoryStat {
  count: number;
  bytes: number;
}

export interface ModelManifest {
  revision: string;
  fileCount: number;
  totalBytes: number;
  safetensorsShardCount: number;
  categories: Record<ManifestCategory, CategoryStat>;
  files: ManifestFile[];
  manifestSha256: string;
  source: "tree" | "siblings";
}

export type DossierKind = "mbom" | "comparison";

export interface ComparisonVerdict {
  licenseVerdict: string;
  accessVerdict: string;
  adoptionLeader: string;
  weightFormatVerdict: string;
}

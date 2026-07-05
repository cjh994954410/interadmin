/**
 * Mongoose Model type definitions — shared across all routes and services.
 */

// ── User ──
export type PermissionLevel = "hidden" | "view" | "edit";

export interface UserPermissions {
  dashboard: PermissionLevel;
  requirements: PermissionLevel;
  customers: PermissionLevel;
  deployments: PermissionLevel;
  ops: PermissionLevel;
  materials: PermissionLevel;
  banks: PermissionLevel;
  erp: PermissionLevel;
  admin: PermissionLevel;
  report: PermissionLevel;
}

export interface IUser {
  _id: string;
  name: string;
  username: string;
  password: string;
  branch: string;
  status: "active" | "disabled";
  avatar?: string;
  permissions: UserPermissions;
  lastLoginAt?: Date;
  failedLogins: number;
  lockedUntil?: Date;
  passwordChangedAt?: Date;
  passwordHistory: string[];
  createdAt: Date;
  updatedAt: Date;
}

// ── Requirement ──
export type RequirementStatus =
  "draft" | "submitted" | "following" | "testing" | "released";
export type RequirementPriority = "P0" | "P1" | "P2";
export type RequirementFlag = "blocked" | "lagging";

export interface LedgerEntry {
  content: string;
  tags: string[];
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
}

export interface StatusHistoryEntry {
  from: string;
  to: string;
  changedBy?: string;
  changedAt: string;
}

export interface IRequirement {
  _id: string;
  title: string;
  system: string;
  customer: string;
  priority: RequirementPriority;
  status: RequirementStatus;
  flags: RequirementFlag[];
  description?: string;
  screenshots: string[];
  ledgers: LedgerEntry[];
  statusHistory: StatusHistoryEntry[];
  submitDate?: string;
  dueDate?: string;
  submitter?: string;
  follower?: string;
  assignee?: string | IUser;
  reporter?: string;
  createdBy?: string | IUser;
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── Customer ──
export type CustomerStage =
  "lead" | "contact" | "proposal" | "negotiation" | "deployed" | "failed";

export interface FollowUp {
  date: string;
  method: string;
  summary: string;
  nextStep?: string;
  nextStepDate?: string;
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
}

export interface ICustomer {
  _id: string;
  name: string;
  manager?: string;
  managerPhone?: string;
  branch?: string;
  firstContactDate?: string;
  salesPerson?: string;
  isPaid: boolean;
  estimatedMarketingDate?: string;
  otherBanks: string[];
  systemInfo?: string;
  notes?: string;
  stage: CustomerStage;
  failReason?: string;
  transferredToDeploy: boolean;
  followUps: FollowUp[];
  createdBy?: string;
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── Deployment ──
export type DeploymentStatus = "preparing" | "deploying" | "testing" | "live";

export interface DeployTask {
  name: string;
  label: string;
  done: boolean;
  doneAt?: string;
  optional?: boolean;
}

export interface IDeployment {
  _id: string;
  customerId?: string | ICustomer;
  customerName: string;
  customerManager?: string;
  branch?: string;
  isPaid: boolean;
  product?: string;
  status: DeploymentStatus;
  deployer?: string | IUser;
  deployerName: string[];
  systemInfo?: string;
  contactName?: string;
  contactPhone?: string;
  estimatedGoLive?: string;
  tasks: DeployTask[];
  blocked: boolean;
  blockReason?: string;
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── OpsCustomer ──
export type OpsStatus = "normal" | "warning" | "abnormal";

export interface IOpsCustomer {
  _id: string;
  customerName: string;
  customerManager?: string;
  branch?: string;
  isPaid: boolean;
  goLiveDate?: string;
  status: OpsStatus;
  isActive: boolean;
  statusHistory: StatusHistoryEntry[];
  adminA?: string;
  adminB?: string;
  bankConnections: string[];
  product?: string;
  erpSystems: string[];
  lastCheckDate?: string;
  lastCheckBy?: string | IUser;
  usageInfo?: string;
  ledgers: LedgerEntry[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  isOnePlusOne?: boolean; // virtual
}

// ── Material ──
export type MaterialStatus = "available" | "inuse" | "expired";

export interface IMaterial {
  _id: string;
  code: string;
  name: string;
  type?: string;
  accountInfo?: string;
  secretInfo?: string;
  description?: string;
  status: MaterialStatus;
  attachments: { name: string; url: string; size: number; uploadedAt: Date }[];
  borrowRecords: {
    customerName: string;
    contactName: string;
    reason: string;
    borrowedAt: Date;
    expectedReturn: Date;
    returnedAt?: Date;
    borrowedBy?: string;
  }[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── Bank ──
export interface IBank {
  _id: string;
  name: string;
  icon?: string;
  accessCount: number;
  procedure: { step: number; content: string }[];
  launchPath?: string;
  problems: string[];
  relatedMaterials: string[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── ERP ──
export type ErpStatus = "done" | "progress" | "blocked";

export interface IErpIntegration {
  _id: string;
  vendor: string;
  version: string;
  status: ErpStatus;
  owner?: string;
  techNotes?: string;
  customers: { name: string; goLiveDate: string; status: string }[];
  apis: { name: string; label: string; status: "done" | "testing" | "none" }[];
  apiVersions: { version: string; date: string; changes: string }[];
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ── Others ──
export interface IAuditLog {
  _id: string;
  userId: string;
  userName: string;
  module: string;
  action: string;
  detail: string;
  ip: string;
  createdAt: Date;
}

export interface ICalendarEvent {
  _id: string;
  date: string;
  period: "AM" | "PM";
  type: string;
  person: string[];
  label: string;
  customer?: string;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDict {
  name: string;
  branches: string[];
  systems: string[];
  products: string[];
  banks: string[];
  erpVendors: string[];
  apiFunctions: string[];
}

export interface ISystemConfig {
  key: string;
  value: any;
  description: string;
}

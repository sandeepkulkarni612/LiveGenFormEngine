export interface WorkflowStage {
  name: string;
  assigneeEmails: string[];
  dueAfterHours: number;
}

export interface WorkflowFieldTrigger {
  fieldName: string;
  whenValue: string;
  action: 'start_approval' | 'notify';
  notifyEmails: string[];
}

export interface WorkflowApproval {
  workflowRecordId: string;
  approvalNumber?: number;
  formCode: string;
  formRecordId: string;
  requestType?: 'create' | 'update' | 'delete' | null;
  stageName: string;
  stageNumber: number;
  dueAt: string | null;
  createdDate?: string;
  startedBy: string;
  comments?: string;
  recordData?: Record<string, unknown> | null;
  isLoadingRecord?: boolean;
}

export interface WorkflowUser {
  email: string;
  displayName: string;
}

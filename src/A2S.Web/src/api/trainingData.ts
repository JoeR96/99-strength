import apiClient from './apiClient';

/** A copy of the training data kept on the server from before a wipe or a restore. */
export interface TrainingBackupDto {
  id: string;
  createdAtUtc: string;
  /** Names of the programs in it. */
  plans: string[];
  sessions: number;
}

/** `/api/v1/training-data`: export, end the plan, wipe into a backup, put a backup back. */
export const trainingDataApi = {
  export: async (): Promise<Blob> => (await apiClient.get<Blob>('/training-data/export', { responseType: 'blob' })).data,

  endPlan: async (): Promise<void> => {
    await apiClient.post('/training-data/end-plan');
  },

  wipe: async (): Promise<void> => {
    await apiClient.post('/training-data/wipe');
  },

  backups: async (): Promise<TrainingBackupDto[]> => (await apiClient.get<TrainingBackupDto[]>('/training-data/backups')).data,

  restore: async (id: string): Promise<void> => {
    await apiClient.post(`/training-data/backups/${id}/restore`);
  },
};

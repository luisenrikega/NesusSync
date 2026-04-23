export interface Task {
  id: string;
  name: string;
  color: string;
  userId: string;
}

export interface TimeLog {
  id?: string;
  taskId: string;
  durationSeconds: number;
  date: string; // YYYY-MM-DD
  userId: string;
  createdAt: any;
}

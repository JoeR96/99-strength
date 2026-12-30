import toast from 'react-hot-toast';
import { trainingDataApi } from '@/api/trainingData';
import { todayLocal } from '@/lib/localDate';

/** Downloads everything the app holds about your training (plans, sessions, cardio, routines, habits, weigh-ins) as JSON. */
export async function exportData(): Promise<void> {
  try {
    const url = URL.createObjectURL(await trainingDataApi.export());
    const link = document.createElement('a');
    link.href = url;
    link.download = `99-strength-export-${todayLocal()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('Data exported');
  } catch {
    toast.error("Couldn't export your data. Try again.");
  }
}

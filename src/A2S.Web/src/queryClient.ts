import { isAxiosError } from 'axios';
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 5 minutes
      staleTime: 5 * 60 * 1000,
      // Cache data for 30 minutes
      gcTime: 30 * 60 * 1000,
      // Up to 3 retries, but not when the server refused the request: asking again gives the same answer
      retry: (count, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        const refused = status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
        return !refused && count < 3;
      },
      // Don't refetch on window focus by default
      refetchOnWindowFocus: false,
    },
    mutations: {
      // Retry mutations once on failure
      retry: 1,
    },
  },
});

export default queryClient;
